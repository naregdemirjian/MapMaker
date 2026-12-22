// (D11000, D11002) Saving online: two computers (two projects folders) and one cloud folder between them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync, mkdirSync, writeFileSync, readdirSync, truncateSync, readFileSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ProjectRegistry, OWN_DIRS } from '../src/server/projects.ts';
import { OnlineSaving, findDrives, STAMP, UNFINISHED, QUIET_MS, LONGEST_MS, type OnlineStamp } from '../src/server/online.ts';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';

function add(reg: ProjectRegistry, id: string, name: string): void {
  const db = reg.get(id);
  const w = World.fromSnapshot(db.snapshot());
  const r = cmd.createEntity(w, { type_id: 'polity', name });
  db.commit(r.label, r.diffs, db.journalState().head);
}
const names = (reg: ProjectRegistry, id: string) => World.fromSnapshot(reg.get(id).snapshot()).all('entity').map((e) => e.name);
const stateOf = async (o: OnlineSaving, name: string) => (await o.status()).projects.find((p) => p.name === name)?.state;

async function two() {
  const dirs = [mkdtempSync(join(tmpdir(), 'mm-mac-')), mkdtempSync(join(tmpdir(), 'mm-win-')), mkdtempSync(join(tmpdir(), 'mm-cloud-'))];
  const mac = new ProjectRegistry(dirs[0]), win = new ProjectRegistry(dirs[1]);
  /** Windows that have a project open on the second computer: the project's name to the windows' names. */
  const open = new Map<string, string[]>();
  const onMac = new OnlineSaving(mac, () => false, 'Mac'), onWin = new OnlineSaving(win, (id, but) => (open.get(id) ?? []).some((w) => w !== but), 'Windows');
  await onMac.connect({ folder: dirs[2] });
  await onWin.connect({ folder: dirs[2] });
  const end = () => { mac.closeAll(); win.closeAll(); for (const d of dirs) rmSync(d, { recursive: true, force: true }); };
  return { mac, win, onMac, onWin, cloud: dirs[2], open, end };
}

test('a project saved online on one computer comes to the other, and changes go both ways', async () => {
  const t = await two();
  try {
    const { id } = t.mac.create('Atlas');
    add(t.mac, id, 'Zoomland');
    t.mac.get(id).createVersion('Kept');
    // Everything of a project's own goes with it (a folder added to `OWN_DIRS` must be added here too).
    for (const d of OWN_DIRS) { mkdirSync(join(t.mac.dirOf(id), d)); writeFileSync(join(t.mac.dirOf(id), d, 'one.bin'), `a file of ${d}`); }
    assert.equal(await stateOf(t.onMac, 'Atlas'), 'save');
    assert.deepEqual((await t.onMac.sync()).saved, ['Atlas']);
    assert.equal(await stateOf(t.onMac, 'Atlas'), 'same');
    assert.ok(!existsSync(join(t.cloud, 'Atlas.mapmaker', 'backups')), 'no backups online');
    assert.equal(t.onMac.doing, null);
    // The other computer: it is new there, and comes by itself.
    assert.equal(await stateOf(t.onWin, 'Atlas'), 'get');
    assert.deepEqual((await t.onWin.sync()).got, ['Atlas']);
    assert.ok(names(t.win, 'Atlas').includes('Zoomland'));
    for (const d of OWN_DIRS) assert.ok(existsSync(join(t.win.dirOf('Atlas'), d, 'one.bin')), `its ${d} too`);
    assert.ok(readdirSync(join(t.win.dirOf('Atlas'), 'versions')).length >= 1, 'and its versions');
    assert.deepEqual(readdirSync(join(t.win.root, '.incoming')), [], 'nothing left where it was held');
    assert.equal(await stateOf(t.onWin, 'Atlas'), 'same');
    // Opening and looking changes nothing; a change there goes back (also a version only renamed).
    assert.deepEqual((await t.onWin.sync()).saved, []);
    t.win.get('Atlas').renameVersion(t.win.get('Atlas').versions()[0].id, 'Kept, renamed');
    assert.equal(await stateOf(t.onWin, 'Atlas'), 'save');
    await t.onWin.sync();
    assert.deepEqual((await t.onMac.sync()).got, ['Atlas']);
    assert.equal(t.mac.get('Atlas').versions()[0].label, 'Kept, renamed');
    assert.equal(await stateOf(t.onWin, 'Atlas'), 'same');
    add(t.win, 'Atlas', 'Winland');
    assert.equal(await stateOf(t.onWin, 'Atlas'), 'save');
    await t.onWin.sync();
    assert.equal(await stateOf(t.onMac, 'Atlas'), 'get');
    const backupsBefore = readdirSync(join(t.mac.dirOf('Atlas'), 'backups')).length;
    assert.deepEqual((await t.onMac.sync()).got, ['Atlas']);
    assert.ok(names(t.mac, 'Atlas').includes('Winland'));
    assert.ok(readdirSync(join(t.mac.dirOf('Atlas'), 'backups')).length > backupsBefore, 'what was here is backed up first');
    assert.equal(await stateOf(t.onMac, 'Atlas'), 'same');
  } finally { t.end(); }
});

test('changed on both computers: nothing happens by itself; the user chooses, and the other is in the backups', async () => {
  const t = await two();
  try {
    const { id } = t.mac.create('Atlas');
    await t.onMac.sync(); await t.onWin.sync();
    add(t.mac, id, 'Macland');
    add(t.win, 'Atlas', 'Winland');
    await t.onMac.sync();
    assert.equal(await stateOf(t.onWin, 'Atlas'), 'both');
    const r = await t.onWin.sync();
    assert.deepEqual([r.saved, r.got], [[], []]);
    assert.ok(names(t.win, 'Atlas').includes('Winland'));
    await t.onWin.get('Atlas'); // "keep the online one"
    assert.ok(names(t.win, 'Atlas').includes('Macland') && !names(t.win, 'Atlas').includes('Winland'));
    assert.equal(await stateOf(t.onWin, 'Atlas'), 'same');
    // The other way: "keep this computer's". The first computer then takes it, as it was made from its own save.
    add(t.mac, id, 'Mac2'); add(t.win, 'Atlas', 'Win2');
    await t.onMac.sync();
    assert.equal(await stateOf(t.onWin, 'Atlas'), 'both');
    await assert.rejects(t.onWin.save('Atlas'), /choose which to keep/, 'never over another computer\'s save unasked');
    await t.onWin.save('Atlas', true);
    assert.equal(await stateOf(t.onMac, 'Atlas'), 'get');
    await assert.rejects(t.onMac.save('Atlas'), /load it first/);
    await assert.rejects(t.onMac.save('Atlas', true), /load it first/);
    // Two projects of one name that never met are not mixed up either.
    t.mac.create('Twin'); t.win.create('Twin');
    await t.onMac.sync();
    assert.equal(await stateOf(t.onWin, 'Twin'), 'both');
  } finally { t.end(); }
});

test('a save made beside another (the drive was slow) never replaces work silently: both computers are asked', async () => {
  const t = await two();
  try {
    const { id } = t.mac.create('Atlas');
    await t.onMac.sync(); await t.onWin.sync();
    // The Mac saves a change, but the drive has not carried it yet: the other computer still sees the old save.
    add(t.mac, id, 'Macland');
    const old = readFileSync(join(t.cloud, 'Atlas.mapmaker', STAMP), 'utf8'), oldDb = readFileSync(join(t.cloud, 'Atlas.mapmaker', 'project.db'));
    await t.onMac.save('Atlas');
    const macs = readFileSync(join(t.cloud, 'Atlas.mapmaker', STAMP), 'utf8'), macDb = readFileSync(join(t.cloud, 'Atlas.mapmaker', 'project.db'));
    writeFileSync(join(t.cloud, 'Atlas.mapmaker', STAMP), old); writeFileSync(join(t.cloud, 'Atlas.mapmaker', 'project.db'), oldDb);
    add(t.win, 'Atlas', 'Winland');
    assert.deepEqual((await t.onWin.sync()).saved, ['Atlas'], 'it knows of no other save');
    // The Mac has nothing new of its own, but the save online was not made from its own: it is asked, not replaced.
    assert.equal(await stateOf(t.onMac, 'Atlas'), 'both');
    assert.deepEqual((await t.onMac.sync()).got, []);
    assert.ok(names(t.mac, id).includes('Macland'));
    // And should the drive keep the Mac's save in the end, the other computer is asked as well.
    writeFileSync(join(t.cloud, 'Atlas.mapmaker', STAMP), macs); writeFileSync(join(t.cloud, 'Atlas.mapmaker', 'project.db'), macDb);
    assert.equal(await stateOf(t.onWin, 'Atlas'), 'both');
    assert.equal(await stateOf(t.onMac, 'Atlas'), 'same');
    // Each save names the ones before it.
    const stamp = JSON.parse(macs) as OnlineStamp;
    assert.deepEqual(stamp.history, [(JSON.parse(old) as OnlineStamp).save]);
  } finally { t.end(); }
});

test('a save still arriving, a newer one while the project is open, deleted and renamed projects', async () => {
  const t = await two();
  try {
    const { id } = t.mac.create('Atlas');
    await t.onMac.sync(); await t.onWin.sync();
    // Open in a window on the other computer: the newer save waits; the window itself may ask for it.
    add(t.mac, id, 'Macland'); await t.onMac.sync();
    t.open.set('Atlas', ['w1']);
    assert.equal(await stateOf(t.onWin, 'Atlas'), 'open');
    assert.deepEqual((await t.onWin.sync()).got, []);
    await assert.rejects(t.onWin.get('Atlas'), /open in a window/);
    await assert.rejects(t.onWin.get('Atlas', 'w2'), /open in a window/);
    assert.deepEqual(await t.onWin.get('Atlas', 'w1'), { name: 'Atlas' });
    assert.ok(names(t.win, 'Atlas').includes('Macland'));
    t.open.clear();
    // Half carried by the drive: left alone by every computer, whatever was changed there meanwhile (it may be
    // another computer's save on its way)...
    add(t.mac, id, 'Mac2'); await t.onMac.sync();
    const marker = join(t.mac.dirOf(id), UNFINISHED);
    assert.ok(!existsSync(marker), 'a save that ended leaves no mark of one under way');
    const there = join(t.cloud, 'Atlas.mapmaker', 'project.db');
    truncateSync(there, 4096);
    assert.equal(await stateOf(t.onWin, 'Atlas'), 'arriving');
    await assert.rejects(t.onWin.get('Atlas'), /still arriving/);
    assert.ok(!names(t.win, 'Atlas').includes('Mac2'));
    assert.equal(await stateOf(t.onMac, 'Atlas'), 'arriving', 'nothing new here: it waits too');
    add(t.mac, id, 'Mac3');
    assert.equal(await stateOf(t.onMac, 'Atlas'), 'arriving', 'changed here meanwhile: still left alone');
    await assert.rejects(t.onMac.save(id), /still arriving/);
    t.onMac.touched(id, 0);
    assert.deepEqual(await t.onMac.tick(QUIET_MS), [], 'nor written over by itself');
    // ...but made again by the computer whose own save it was (it did not finish: the project still says so).
    writeFileSync(marker, '{}');
    assert.equal(await stateOf(t.onMac, 'Atlas'), 'save', 'its own save that did not finish is made again');
    await t.onMac.sync();
    assert.ok(!existsSync(marker));
    assert.deepEqual((await t.onWin.sync()).got, ['Atlas']);
    assert.ok(names(t.win, 'Atlas').includes('Mac3'));
    // (A mark left by a save that failed before it wrote anything online goes once the online save is seen whole.)
    writeFileSync(marker, '{}');
    assert.equal(await stateOf(t.onMac, 'Atlas'), 'same');
    assert.ok(!existsSync(marker));
    // Renamed on one computer: renamed online and on the other, not doubled.
    t.mac.rename('Atlas', 'World');
    assert.deepEqual((await t.onMac.sync()).saved, ['World']);
    assert.deepEqual(readdirSync(t.cloud).filter((f) => f.endsWith('.mapmaker')), ['World.mapmaker']);
    assert.deepEqual((await t.onWin.sync()).got, ['World']);
    assert.deepEqual(t.win.list().map((p) => p.id), ['World']);
    // Only the letters' case changed: the same on both, and no saving back and forth.
    t.mac.rename('World', 'WORLD');
    assert.deepEqual((await t.onMac.sync()).saved, ['WORLD']);
    assert.deepEqual((await t.onWin.sync()).got, ['WORLD']);
    assert.deepEqual(t.win.list().map((p) => p.id), ['WORLD']);
    assert.deepEqual([(await t.onWin.sync()).saved, (await t.onMac.sync()).got], [[], []]);
    t.mac.rename('WORLD', 'World'); await t.onMac.sync(); await t.onWin.sync();
    // Deleted on one computer: it does not come back by itself, and stays online and on the other.
    t.win.remove('World');
    assert.equal(await stateOf(t.onWin, 'World'), 'removed-here');
    assert.deepEqual((await t.onWin.sync()).got, []);
    assert.equal(await stateOf(t.onMac, 'World'), 'same');
    // The online save taken away: the other computer keeps its project and does not put it back unasked.
    await t.onWin.removeOnline('World');
    assert.ok(existsSync(join(t.cloud, 'Removed', 'World.mapmaker', 'project.db')));
    assert.equal(await stateOf(t.onMac, 'World'), 'gone-online');
    assert.deepEqual((await t.onMac.sync()).saved, []);
    await t.onMac.forget('World');
    assert.deepEqual((await t.onMac.sync()).saved, ['World']);
    assert.ok(existsSync(join(t.cloud, 'World.mapmaker', STAMP)));
  } finally { t.end(); }
});

test('a project\'s switch: off, it is neither saved online nor fetched; on again, it goes on as before', async () => {
  const t = await two();
  try {
    const { id } = t.mac.create('Atlas');
    t.mac.create('Private');
    assert.equal((await t.onMac.setAuto('Private', false)).project?.state, 'off');
    assert.deepEqual((await t.onMac.sync()).saved, ['Atlas']);
    assert.deepEqual(readdirSync(t.cloud), ['Atlas.mapmaker']);
    assert.deepEqual(await t.onMac.saveChanged(), []);
    await t.onWin.sync();
    // Switched off where it was online before: the other computer's saves stay away, and its own stay here.
    await t.onWin.setAuto('Atlas', false);
    add(t.mac, id, 'Macland'); await t.onMac.sync();
    add(t.win, 'Atlas', 'Winland');
    assert.equal(await stateOf(t.onWin, 'Atlas'), 'off');
    const r = await t.onWin.sync();
    assert.deepEqual([r.saved, r.got], [[], []]);
    // One project's state alone, as the window that has it open asks for it.
    assert.deepEqual(await t.onWin.project('Atlas'), { connected: true, drive: 'A folder', reachable: true, project: { name: 'Atlas', state: 'off', here: true, online: true, savedAt: (await t.onMac.status()).projects.find((p) => p.name === 'Atlas')!.savedAt, computer: 'Mac', onlineName: undefined } });
    assert.equal((await t.onWin.project('Nothing')).project, null);
    // On again: both had changed meanwhile, so the user is asked.
    assert.equal((await t.onWin.setAuto('Atlas', true)).project?.state, 'both');
    await assert.rejects(t.onWin.setAuto('Nothing', false), /does not exist/);
    assert.equal((await t.onMac.setAuto('Private', true)).project?.state, 'save');
  } finally { t.end(); }
});

test('kept planets go online and send the project there, but are never "changed here" when two computers are compared', async () => {
  const t = await two();
  try {
    const { id } = t.mac.create('Atlas');
    await t.onMac.sync(); await t.onWin.sync();
    const planet = (reg: ProjectRegistry, key: string, bytes: string) => { mkdirSync(join(reg.dirOf('Atlas'), 'foundations'), { recursive: true }); writeFileSync(join(reg.dirOf('Atlas'), 'foundations', `${key}.mmf`), bytes); };
    // A planet worked out and kept on the Mac: the project goes online with it.
    planet(t.mac, 'a'.repeat(32), 'the planet as the Mac made it');
    assert.equal(await stateOf(t.onMac, 'Atlas'), 'save');
    // Meanwhile the other computer looked at the same planet and kept its own: no work of its own, so the Mac's comes.
    planet(t.win, 'a'.repeat(32), 'the planet as Windows made it!');
    planet(t.win, 'b'.repeat(32), 'another, only here');
    add(t.mac, id, 'Macland');
    await t.onMac.sync();
    assert.equal(await stateOf(t.onWin, 'Atlas'), 'get');
    await t.onWin.sync();
    assert.equal(readFileSync(join(t.win.dirOf('Atlas'), 'foundations', `${'a'.repeat(32)}.mmf`), 'utf8'), 'the planet as the Mac made it', 'the same planet on both');
    assert.ok(existsSync(join(t.win.dirOf('Atlas'), 'foundations', `${'b'.repeat(32)}.mmf`)), 'what was only here stays');
    assert.equal(await stateOf(t.onWin, 'Atlas'), 'same');
    // Reading a kept planet marks it as used (its time changes): that is no change, and it is not carried again.
    const f = join(t.mac.dirOf('Atlas'), 'foundations', `${'a'.repeat(32)}.mmf`), later = new Date(Date.now() + 3_600_000);
    utimesSync(f, later, later);
    assert.equal(await stateOf(t.onMac, 'Atlas'), 'same');
  } finally { t.end(); }
});

test('a project goes online by itself two minutes after it was last written to, and at the latest after ten', async () => {
  const t = await two();
  try {
    const { id } = t.mac.create('Atlas');
    await t.onMac.sync();
    const t0 = 1_000_000_000;
    add(t.mac, id, 'One');
    t.onMac.touched(id, t0);
    assert.deepEqual(await t.onMac.tick(t0 + QUIET_MS - 1000), [], 'not yet');
    assert.deepEqual(await t.onMac.tick(t0 + QUIET_MS), ['Atlas']);
    assert.equal(await stateOf(t.onMac, 'Atlas'), 'same');
    assert.deepEqual(await t.onMac.tick(t0 + 2 * QUIET_MS), [], 'once');
    const stamp = readFileSync(join(t.cloud, 'Atlas.mapmaker', STAMP), 'utf8');
    await t.onMac.save(id);
    assert.equal(readFileSync(join(t.cloud, 'Atlas.mapmaker', STAMP), 'utf8'), stamp, 'nothing changed: nothing is written');
    // Worked on without a pause of two minutes: after ten minutes it goes in the first pause of a few seconds.
    add(t.mac, id, 'Two');
    for (let at = t0; at <= t0 + LONGEST_MS; at += 60_000) { t.onMac.touched(id, at); assert.deepEqual(await t.onMac.tick(at + 1000), []); }
    assert.deepEqual(await t.onMac.tick(t0 + LONGEST_MS + 5000), ['Atlas']);
    // Written to without anything changed (a picture of the window, say): nothing is saved.
    t.onMac.touched(id, t0);
    assert.deepEqual(await t.onMac.tick(t0 + QUIET_MS), []);
    // Switched off: never.
    await t.onMac.setAuto(id, false);
    add(t.mac, id, 'Three');
    t.onMac.touched(id, t0);
    assert.deepEqual(await t.onMac.tick(t0 + QUIET_MS), []);
    // Not turned on at all: nothing, and no fault.
    await t.onMac.disconnect();
    t.onMac.touched(id, t0);
    assert.deepEqual(await t.onMac.tick(t0 + QUIET_MS), []);
  } finally { t.end(); }
});

test('the drives on a Mac and on Windows are found where their programs put them; the projects folder is refused', async () => {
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
    assert.equal((await o.status()).connected, false);
    assert.deepEqual(await o.project('Anything'), { connected: false, drive: null, reachable: false, project: null });
    await assert.rejects(o.connect({ folder: reg.root }), /own projects/);
    await assert.rejects(o.connect({ drive: 'google' }, []), /not found/);
    const s = await o.connect({ drive: 'google' }, findDrives(home, 'darwin', {}));
    assert.ok(s.folder!.endsWith(join('My Drive', 'Map Maker')) && existsSync(s.folder!));
    // The drive's folder gone (its program not running): said, and nothing is done.
    rmSync(s.folder!, { recursive: true });
    assert.deepEqual([(await o.status()).reachable, (await o.sync()).saved, await o.saveChanged()], [false, [], []]);
    assert.equal((await o.disconnect()).connected, false);
    reg.closeAll();
  } finally { rmSync(home, { recursive: true, force: true }); }
});
