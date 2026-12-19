// (D616, start-40) A project's folder dropped on the Projects window: its files sent one by one, then added under a free
// name; paths that could lead outside it, folders without a project and damaged files refused.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ProjectRegistry, incomingPath } from '../src/server/projects.ts';
import { droppedName, looksLikeProject } from '../src/ui/project-drop.ts';

test('paths inside a dropped folder', () => {
  assert.deepEqual(incomingPath('project.db'), ['project.db']);
  assert.deepEqual(incomingPath('backups/backup-1.db'), ['backups', 'backup-1.db']);
  for (const bad of ['', '../x', 'a/../../x', '/etc/passwd', 'a//b', 'C:\\x', 'a\\b', 'a/./b', 'x:y', 'a/b/c/d/e/f/g/h/i']) assert.equal(incomingPath(bad), null, bad);
  assert.equal(droppedName('Atlas.mapmaker'), 'Atlas');
  assert.equal(droppedName('.mapmaker'), 'Project');
  assert.ok(looksLikeProject([{ path: 'project.db', file: null as unknown as File }]));
  assert.ok(!looksLikeProject([{ path: 'sub/project.db', file: null as unknown as File }]));
});

test('a dropped project is added under a free name with its files; no project, no folder left', () => {
  const root = mkdtempSync(join(tmpdir(), 'mapmaker-drop-'));
  const reg = new ProjectRegistry(root);
  try {
    const made = reg.create('Atlas');
    reg.get(made.id).createVersion('Kept');
    reg.closeAll();
    const src = made.dir;
    const t = reg.incomingStart('Atlas.mapmaker');
    reg.incomingFile(t, 'project.db', readFileSync(join(src, 'project.db')));
    for (const f of readdirSync(join(src, 'versions'))) reg.incomingFile(t, `versions/${f}`, readFileSync(join(src, 'versions', f)));
    assert.throws(() => reg.incomingFile(t, '../evil.txt', new Uint8Array([1])), /Not a file of a project/);
    const p = reg.incomingFinish(t);
    assert.equal(p.id, 'Atlas (2)');
    assert.equal(reg.get(p.id).versions().length, 1, 'its versions came with it');
    assert.ok(!existsSync(join(root, 'evil.txt')));
    // Not a project: refused, nothing left behind.
    const t2 = reg.incomingStart('Holiday photos');
    reg.incomingFile(t2, 'a.jpg', new Uint8Array([1, 2]));
    assert.throws(() => reg.incomingFinish(t2), /not a Map Maker project/);
    const t3 = reg.incomingStart('Broken');
    reg.incomingFile(t3, 'project.db', new Uint8Array(4096).fill(7));
    assert.throws(() => reg.incomingFinish(t3), /damaged/);
    assert.deepEqual(readdirSync(join(root, '.incoming')), []);
    assert.deepEqual(reg.list().map((x) => x.id).sort(), ['Atlas', 'Atlas (2)']);
    assert.throws(() => reg.incomingFile('nope', 'project.db', new Uint8Array([1])), /no longer/);
  } finally { reg.closeAll(); rmSync(root, { recursive: true, force: true }); }
});
