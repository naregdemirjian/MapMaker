// (D11000) Saving online: two computers (two projects folders) and one cloud folder between them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync, mkdirSync, writeFileSync, readdirSync, truncateSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ProjectRegistry } from '../src/server/projects.ts';
import { OnlineSaving, findDrives, STAMP } from '../src/server/online.ts';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';

function add(reg: ProjectRegistry, id: string, name: string): void {
  const db = reg.get(id);
  const w = World.fromSnapshot(db.snapshot());
  const r = cmd.createEntity(w, { type_id: 'polity', name });
  db.commit(r.label, r.diffs, db.journalState().head);
}
const names = (reg: ProjectRegistry, id: string) => World.fromSnapshot(reg.get(id).snapshot()).all('entity').map((e) => e.name);
const stateOf = (o: OnlineSaving, name: string) => o.status().projects.find((p) => p.name === name)?.state;

function two() {
  const dirs = [mkdtempSync(join(tmpdir(), 'mm-mac-')), mkdtempSync(join(tmpdir(), 'mm-win-')), mkdtempSync(join(tmpdir(), 'mm-cloud-'))];
  const mac = new ProjectRegistry(dirs[0]), win = new ProjectRegistry(dirs[1]);
  const open = new Set<string>();
  const onMac = new OnlineSaving(mac, () => false, 'Mac'), onWin = new OnlineSaving(win, (id) => open.has(id), 'Windows');
  onMac.connect({ folder: dirs[2] });
  onWin.connect({ folder: dirs[2] });
  const end = () => { mac.closeAll(); win.closeAll(); for (const d of dirs) rmSync(d, { recursive: true, force: true }); };
  return { mac, win, onMac, onWin, cloud: dirs[2], open, end };
}

test('a project saved online on one computer comes to the other, and changes go both ways', () => {
  const t = two();
  try {
    const { id } = t.mac.create('Atlas');
    add(t.mac, id, 'Zoomland');
    t.mac.get(id).createVersion('Kept');
    mkdirSync(join(t.mac.dirOf(id), 'assets'));
    writeFileSync(join(t.mac.dirOf(id), 'assets', 'flag.png'), 'a picture');
    assert.equal(stateOf(t.onMac, 'Atlas'), 'save');
    assert.deepEqual(t.onMac.sync().saved, ['Atlas']);
    assert.equal(stateOf(t.onMac, 'Atlas'), 'same');
    assert.ok(!existsSync(join(t.cloud, 'Atlas.mapmaker', 'backups')), 'no backups online');
    // The other computer: it is new there, and comes by itself.
    assert.equal(stateOf(t.onWin, 'Atlas'), 'get');
    assert.deepEqual(t.onWin.sync().got, ['Atlas']);
    assert.ok(names(t.win, 'Atlas').includes('Zoomland'));
    assert.ok(existsSync(join(t.win.dirOf('Atlas'), 'assets', 'flag.png')), 'its pictures too');
    assert.ok(readdirSync(join(t.win.dirOf('Atlas'), 'versions')).length >= 1, 'and its versions');
    assert.equal(stateOf(t.onWin, 'Atlas'), 'same');
    // Opening and looking changes nothing; a change there goes back.
    assert.deepEqual(t.onWin.sync().saved, []);
    add(t.win, 'Atlas', 'Winland');
    assert.equal(stateOf(t.onWin, 'Atlas'), 'save');
    t.onWin.sync();
    assert.equal(stateOf(t.onMac, 'Atlas'), 'get');
    const backupsBefore = readdirSync(join(t.mac.dirOf('Atlas'), 'backups')).length;
    assert.deepEqual(t.onMac.sync().got, ['Atlas']);
    assert.ok(names(t.mac, 'Atlas').includes('Winland'));
    assert.ok(readdirSync(join(t.mac.dirOf('Atlas'), 'backups')).length > backupsBefore, 'what was here is backed up first');
    assert.equal(stateOf(t.onMac, 'Atlas'), 'same');
  } finally { t.end(); }
});

test('changed on both computers: nothing happens by itself; the user chooses, and the other is in the backups', () => {
  const t = two();
  try {
    const { id } = t.mac.create('Atlas');
    t.onMac.sync(); t.onWin.sync();
    add(t.mac, id, 'Macland');
    add(t.win, 'Atlas', 'Winland');
    t.onMac.sync();
    assert.equal(stateOf(t.onWin, 'Atlas'), 'both');
    const r = t.onWin.sync();
    assert.deepEqual([r.saved, r.got], [[], []]);
    assert.ok(names(t.win, 'Atlas').includes('Winland'));
    t.onWin.get('Atlas'); // "keep the online one"
    assert.ok(names(t.win, 'Atlas').includes('Macland') && !names(t.win, 'Atlas').includes('Winland'));
    assert.equal(stateOf(t.onWin, 'Atlas'), 'same');
    // The other way: "keep this computer's".
    add(t.mac, id, 'Mac2'); add(t.win, 'Atlas', 'Win2');
    t.onMac.sync();
    assert.equal(stateOf(t.onWin, 'Atlas'), 'both');
    t.onWin.save('Atlas');
    assert.equal(stateOf(t.onMac, 'Atlas'), 'get');
    // Two projects of one name that never met are not mixed up either.
    t.mac.create('Twin'); t.win.create('Twin');
    t.onMac.sync();
    assert.equal(stateOf(t.onWin, 'Twin'), 'both');
  } finally { t.end(); }
});

test('a save still arriving, a newer one while the project is open, deleted and renamed projects', () => {
  const t = two();
  try {
    const { id } = t.mac.create('Atlas');
    t.onMac.sync(); t.onWin.sync();
    // Open in a window on the other computer: the newer save waits.
    add(t.mac, id, 'Macland'); t.onMac.sync();
    t.open.add('Atlas');
    assert.equal(stateOf(t.onWin, 'Atlas'), 'open');
    assert.deepEqual(t.onWin.sync().got, []);
    t.open.clear();
    // Half carried by the drive: left alone.
    const there = join(t.cloud, 'Atlas.mapmaker', 'project.db');
    truncateSync(there, 4096);
    assert.equal(stateOf(t.onWin, 'Atlas'), 'arriving');
    assert.throws(() => t.onWin.get('Atlas'), /still arriving/);
    assert.ok(!names(t.win, 'Atlas').includes('Macland'));
    t.onMac.save('Atlas');
    assert.deepEqual(t.onWin.sync().got, ['Atlas']);
    // Renamed on one computer: renamed online and on the other, not doubled.
    t.mac.rename('Atlas', 'World');
    assert.deepEqual(t.onMac.sync().saved, ['World']);
    assert.deepEqual(readdirSync(t.cloud).filter((f) => f.endsWith('.mapmaker')), ['World.mapmaker']);
    assert.deepEqual(t.onWin.sync().got, ['World']);
    assert.deepEqual(t.win.list().map((p) => p.id), ['World']);
    // Deleted on one computer: it does not come back by itself, and stays online and on the other.
    t.win.remove('World');
    assert.equal(stateOf(t.onWin, 'World'), 'removed-here');
    assert.deepEqual(t.onWin.sync().got, []);
    assert.equal(stateOf(t.onMac, 'World'), 'same');
    // The online save taken away: the other computer keeps its project and does not put it back unasked.
    t.onWin.removeOnline('World');
    assert.ok(existsSync(join(t.cloud, 'Removed', 'World.mapmaker', 'project.db')));
    assert.equal(stateOf(t.onMac, 'World'), 'gone-online');
    assert.deepEqual(t.onMac.sync().saved, []);
    t.onMac.forget('World');
    assert.deepEqual(t.onMac.sync().saved, ['World']);
    assert.ok(existsSync(join(t.cloud, 'World.mapmaker', STAMP)));
  } finally { t.end(); }
});

test('the drives on a Mac and on Windows are found where their programs put them; the projects folder is refused', () => {
  const home = mkdtempSync(join(tmpdir(), 'mm-home-'));
  try {
    mkdirSync(join(home, 'Library', 'CloudStorage', 'GoogleDrive-someone@example.com', 'My Drive'), { recursive: true });
    mkdirSync(join(home, 'Library', 'Mobile Documents', 'com~apple~CloudDocs'), { recursive: true });
    mkdirSync(join(home, 'Dropbox'));
    mkdirSync(join(home, 'One'));
    assert.deepEqual(findDrives(home, 'darwin', {}).map((d) => d.id), ['google', 'dropbox', 'icloud']);
    assert.deepEqual(findDrives(home, 'win32', { OneDrive: join(home, 'One') }).map((d) => d.id).filter((d) => d !== 'google'), ['onedrive', 'dropbox']);
    const reg = new ProjectRegistry(join(home, 'Projects'));
    const o = new OnlineSaving(reg);
    assert.equal(o.status().connected, false);
    assert.throws(() => o.connect({ folder: reg.root }), /own projects/);
    assert.throws(() => o.connect({ drive: 'google' }, []), /not found/);
    const s = o.connect({ drive: 'google' }, findDrives(home, 'darwin', {}));
    assert.ok(s.folder!.endsWith(join('My Drive', 'Map Maker')) && existsSync(s.folder!));
    assert.equal(o.disconnect().connected, false);
    reg.closeAll();
  } finally { rmSync(home, { recursive: true, force: true }); }
});
