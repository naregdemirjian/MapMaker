// (D615, dialogs-44) The project's picture kept beside each version and backup, shown before Restore.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ProjectRegistry } from '../src/server/projects.ts';

test('a version and a backup keep the picture the project had; a version deleted takes its picture with it', () => {
  const root = mkdtempSync(join(tmpdir(), 'mapmaker-vpic-'));
  const reg = new ProjectRegistry(root);
  try {
    const { id } = reg.create('Atlas');
    const db = reg.get(id);
    const none = db.createVersion('Before any picture');
    assert.equal(db.versionPicture(none.id), null, 'none kept: none shown');
    reg.saveThumbnail(id, Buffer.from([0xff, 0xd8, 1]));
    const v = db.createVersion('Kept');
    assert.deepEqual([...db.versionPicture(v.id)!], [0xff, 0xd8, 1]);
    reg.saveThumbnail(id, Buffer.from([0xff, 0xd8, 2]));
    assert.deepEqual([...db.versionPicture(v.id)!], [0xff, 0xd8, 1], 'the version keeps the picture of its moment');
    const b = db.backupNow();
    const name = b.file.split(/[\\/]/).pop()!;
    assert.deepEqual([...db.backupPicture(name)!], [0xff, 0xd8, 2]);
    assert.equal(db.backupPicture('../thumbnail.db'), null);
    assert.ok(db.backups().every((x) => x.file.endsWith('.db')), 'the pictures are not taken for backups');
    db.deleteVersion(v.id);
    assert.ok(!readdirSync(join(db.dir, 'versions')).some((f) => f.endsWith('.jpg')));
  } finally { reg.closeAll(); rmSync(root, { recursive: true, force: true }); }
});
