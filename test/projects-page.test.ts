// The projects page's actions on the projects folder (D372): rename, duplicate, delete to Recently deleted, restore,
// delete for good after 30 days or when asked, what a project holds, its small picture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ProjectRegistry, TRASH } from '../src/server/projects.ts';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { gregorian } from '../src/core-time/index.ts';

function withRoot(fn: (root: string, reg: ProjectRegistry) => void) {
  const root = mkdtempSync(join(tmpdir(), 'mapmaker-pp-'));
  const reg = new ProjectRegistry(root);
  try { fn(root, reg); } finally { reg.closeAll(); rmSync(root, { recursive: true, force: true }); }
}

/** A project with a country and an event in it (committed as the app would). */
function made(reg: ProjectRegistry, name: string): string {
  const { id } = reg.create(name);
  const db = reg.get(id);
  const w = World.fromSnapshot(db.snapshot());
  for (const r of [cmd.createEntity(w, { type_id: 'polity', name: 'Zoomland' }), cmd.createEvent(w, { name: 'The rise', start: gregorian.fromCivil({ year: 2040 }) })]) {
    db.commit(r.label, r.diffs, db.journalState().head);
  }
  return id;
}

test('rename moves the folder with everything in it; a taken name is refused; the case alone may change', () => withRoot((root, reg) => {
  const a = made(reg, 'Atlas');
  reg.create('Bravo');
  reg.get(a).createVersion('Kept');
  const r = reg.rename(a, 'Atlas: second cut');
  assert.equal(r.id, 'Atlas  second cut'.replace(/\s+/g, ' '));
  assert.ok(!existsSync(join(root, 'Atlas.mapmaker')));
  assert.ok(existsSync(join(r.dir, 'versions')), 'its versions went with it');
  assert.equal(reg.get(r.id).versions().length, 1, 'and open as before');
  assert.throws(() => reg.rename(r.id, 'Bravo'), /already a project called/);
  const c = reg.rename(r.id, 'ATLAS second cut');
  assert.equal(c.id, 'ATLAS second cut');
  assert.deepEqual(reg.list().map((p) => p.id).sort(), ['ATLAS second cut', 'Bravo']);
}));

test('duplicate copies the world and named versions under a free name, not the backups', () => withRoot((_root, reg) => {
  const a = made(reg, 'Atlas');
  reg.get(a).createVersion('Kept');
  const one = reg.duplicate(a), two = reg.duplicate(a);
  assert.equal(one.id, 'Atlas copy');
  assert.equal(two.id, 'Atlas copy (2)');
  assert.ok(!existsSync(join(one.dir, 'backups')), 'no backups copied');
  const db = reg.get(one.id);
  assert.equal(db.versions().length, 1);
  assert.deepEqual((db.snapshot().entity ?? []).map((e) => e.name), (reg.get(a).snapshot().entity ?? []).map((e) => e.name));
}));

test('delete keeps a project 30 days in Recently deleted; it can be restored or removed for good', () => withRoot((root, reg) => {
  const a = made(reg, 'Atlas');
  reg.get(a); // open, as the app would have it
  const gone = reg.remove(a);
  assert.deepEqual(reg.list(), []);
  assert.ok(existsSync(join(root, TRASH, 'Atlas.mapmaker', 'project.db')));
  assert.deepEqual(reg.deleted().map((d) => d.name), ['Atlas']);
  // A new project takes the name meanwhile: the restored one comes back beside it.
  reg.create('Atlas');
  const back = reg.restore(gone.key);
  assert.equal(back.id, 'Atlas (2)');
  assert.ok((reg.get(back.id).snapshot().entity ?? []).some((e) => e.name === 'Zoomland'), 'its world is whole');
  assert.ok(!existsSync(join(back.dir, 'deleted.json')));
  assert.deepEqual(reg.deleted(), []);
  // Deleted again, and removed for good when asked.
  const again = reg.remove(back.id);
  reg.purge(again.key);
  assert.deepEqual(reg.deleted(), []);
  assert.ok(!existsSync(again.dir));
  assert.throws(() => reg.restore(again.key), /no longer in Recently deleted/);
}));

test('a project deleted more than 30 days ago is removed for good when the list is read', () => withRoot((_root, reg) => {
  const d = reg.remove(made(reg, 'Old'));
  const e = reg.remove(made(reg, 'New'));
  const f = join(d.dir, 'deleted.json');
  writeFileSync(f, JSON.stringify({ ...JSON.parse(readFileSync(f, 'utf8')), deleted: new Date(Date.now() - 31 * 86_400_000).toISOString() }));
  assert.deepEqual(reg.deleted().map((x) => x.key), [e.key]);
  assert.ok(!existsSync(d.dir));
}));

test('a name that leaves the projects folder is refused', () => withRoot((_root, reg) => {
  made(reg, 'Atlas');
  for (const bad of ['../Atlas', '..', 'a/b']) {
    assert.throws(() => reg.remove(bad), /does not exist/);
    assert.throws(() => reg.purge(bad), /no longer in Recently deleted/);
  }
  assert.equal(reg.list().length, 1);
}));

test('details tell what a project holds, without a backup taken; its picture is kept in its folder', () => withRoot((_root, reg) => {
  const a = made(reg, 'Atlas');
  reg.closeAll();
  const before = reg.details(a), bare = reg.details(reg.create('Bare').id);
  assert.equal(before.places, bare.places, 'a country is not a place: only cities and things on layers count (D555, start-31)');
  assert.equal(before.events, 1, 'the base world is not counted');
  assert.equal(before.backups, 1, 'only the first');
  assert.ok(before.created && before.bytes > 0);
  assert.equal(reg.details(a).backups, 1, 'reading them took none');
  assert.equal(reg.thumbnail(a), null);
  reg.saveThumbnail(a, Buffer.from([0xff, 0xd8, 0xff]));
  assert.deepEqual([...reg.thumbnail(a)!], [0xff, 0xd8, 0xff]);
  assert.ok(existsSync(join(reg.duplicate(a).dir, 'thumbnail.jpg')), 'a copy has the picture too');
}));

test('a picture the user chose is shown instead of the map\'s own, goes with a copy, and can be taken away (D373)', () => withRoot((_root, reg) => {
  const a = made(reg, 'Atlas');
  reg.saveThumbnail(a, Buffer.from([1]));
  reg.saveThumbnail(a, Buffer.from([2]), true);
  assert.deepEqual([...reg.thumbnail(a)!], [2]);
  assert.equal(reg.list()[0].ownThumb, true);
  reg.saveThumbnail(a, Buffer.from([3])); // the app's next picture of the view does not replace it
  assert.deepEqual([...reg.thumbnail(a)!], [2]);
  const copy = reg.duplicate(a);
  assert.deepEqual([...reg.thumbnail(copy.id)!], [2]);
  reg.removeOwnThumbnail(a);
  assert.deepEqual([...reg.thumbnail(a)!], [3]);
  assert.equal(reg.list().find((p) => p.id === a)!.ownThumb, false);
}));

test('a card tells the first map\'s kind and the years from first event to last; reading it changes no date (D374)', () => withRoot((_root, reg) => {
  const a = made(reg, 'Atlas');
  reg.closeAll();
  const was = reg.list()[0].modified;
  const d = reg.details(a);
  assert.equal(d.span, '1 January 2040', 'one event: its day');
  assert.ok(d.kind === null || ['sphere', 'plane', 'space'].includes(d.kind));
  assert.equal(reg.list()[0].modified, was, 'the project is not moved up the list by being looked at');
}));
