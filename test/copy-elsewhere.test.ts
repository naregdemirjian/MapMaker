// (D614, continuity-29) Save a copy elsewhere: the whole project, its versions and backups, into a folder of one's
// choosing; a copy made there before replaced; the projects folder and the project's own refused.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync, readdirSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ProjectRegistry } from '../src/server/projects.ts';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';

test('the whole project is copied elsewhere, opens there, and a second copy replaces the first', () => {
  const root = mkdtempSync(join(tmpdir(), 'mapmaker-copy-'));
  const stick = mkdtempSync(join(tmpdir(), 'mapmaker-stick-'));
  const reg = new ProjectRegistry(root);
  try {
    const { id } = reg.create('Atlas');
    const db = reg.get(id);
    const w = World.fromSnapshot(db.snapshot());
    const r1 = cmd.createEntity(w, { type_id: 'polity', name: 'Zoomland' });
    db.commit(r1.label, r1.diffs, db.journalState().head);
    db.createVersion('Kept');
    db.backupNow();
    // (D11001) Its own pictures, kept planets and linked files go with it, there and in a duplicate.
    for (const d of ['assets', 'foundations', 'reliefs', 'linked']) { mkdirSync(join(db.dir, d)); writeFileSync(join(db.dir, d, 'one.bin'), d); }
    const out = reg.copyTo(id, stick);
    for (const d of ['assets', 'foundations', 'reliefs', 'linked']) assert.ok(existsSync(join(out.dir, d, 'one.bin')), d);
    const twin = reg.duplicate(id);
    for (const d of ['assets', 'foundations', 'reliefs', 'linked']) assert.ok(existsSync(join(twin.dir, d, 'one.bin')), `duplicate: ${d}`);
    reg.remove(twin.id);
    assert.equal(out.dir, join(stick, 'Atlas.mapmaker'));
    assert.equal(out.replaced, false);
    assert.ok(existsSync(join(out.dir, 'project.db')));
    assert.ok(readdirSync(join(out.dir, 'versions')).length >= 1, 'its versions');
    const backs = readdirSync(join(out.dir, 'backups'));
    assert.equal(backs.length, readdirSync(join(db.dir, 'backups')).length, 'all its backups');
    assert.ok(Math.abs(statSync(join(out.dir, 'backups', backs[0])).mtimeMs - statSync(join(db.dir, 'backups', backs[0])).mtimeMs) < 2, 'with their times');
    // It opens there as a project.
    const other = new ProjectRegistry(stick);
    try { assert.ok(World.fromSnapshot(other.get('Atlas').snapshot()).all('entity').some((e) => e.name === 'Zoomland')); } finally { other.closeAll(); }
    assert.equal(reg.copyTo(id, stick).replaced, true);
    assert.deepEqual(readdirSync(stick), ['Atlas.mapmaker'], 'no half-made folders left');
    assert.throws(() => reg.copyTo(id, root), /own projects folder/);
    assert.throws(() => reg.copyTo(id, join(db.dir, 'backups')), /inside the project/);
    assert.throws(() => reg.copyTo(id, 'relative/path'), /cannot be found/);
    mkdirSync(join(stick, 'x', 'Atlas.mapmaker'), { recursive: true });
    assert.throws(() => reg.copyTo(id, join(stick, 'x')), /not a project/);
  } finally { reg.closeAll(); rmSync(root, { recursive: true, force: true }); rmSync(stick, { recursive: true, force: true }); }
});
