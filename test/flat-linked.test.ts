// (D640, the flat maps' later step 5) The round trip: linked files kept by the service and watched (their state on the
// disk), sending into a linked file's folder (never over a file saved elsewhere unless asked), programs chosen only
// through the picker, a map's signature, and a PSD brought back again: only the layer added is offered, a layer
// brought before and painted further is put in place of its picture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync, chmodSync, utimesSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { readPsd, initializeCanvas } from 'ag-psd';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, addThings, flatOf } from '../src/domain/flat.ts';
import { psdBrought, withWhere, readWhere, exactPlace, bringRows, type PsdNode } from '../src/domain/flat-bring.ts';
import { psdOf, sendSize, whereFile } from '../src/presentation/flat-send.ts';
import { linkState, isFresh, mapSig, sinceBrought, shapeSig, repaintPlace, renameSent, heightFor, mainFile } from '../src/domain/flat-linked.ts';
import { LinkStore, Programs, programName, openWithCommand, openWith, statOf } from '../src/server/linked.ts';
import { createAppServer } from '../src/server/http.ts';

initializeCanvas(() => { throw new Error('no canvas in the tests'); }, (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4), colorSpace: 'srgb' }) as unknown as ImageData);

const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082', 'hex');

test('a linked file\'s state: as Map Maker wrote it, saved elsewhere, gone; noticed once', () => {
  const a = { mtimeMs: 10, size: 5 }, b = { mtimeMs: 11, size: 5 };
  assert.equal(linkState({ wrote: a, now: a }), 'ours');
  assert.equal(linkState({ wrote: a, now: b }), 'saved');
  assert.equal(linkState({ wrote: a, now: null }), 'gone');
  assert.equal(isFresh({ seen: a, now: b }), true);
  assert.equal(isFresh({ seen: b, now: b }), false);
  assert.equal(isFresh({ seen: a, now: null }), false, 'a file gone is no change to take in');
  // The heights of a picture edited to other proportions follow; the same proportions leave it be.
  assert.equal(heightFor(200, 100, 400, 200), 100);
  assert.equal(heightFor(200, 100, 400, 400), 200);
  assert.deepEqual(renameSent([{ name: 'Newtown.psd' }, { name: 'Newtown.where.json' }, { name: 'layers/01 x.png' }], 'Newtown', 'Oldtown').map((f) => f.name), ['Oldtown.psd', 'Oldtown.where.json', 'layers/01 x.png']);
  assert.equal(mainFile('photoshop', 'T'), 'T.psd');
  assert.equal(mainFile('aftereffects', 'T'), 'T.where.json');
  assert.equal(mainFile('game', 'T'), 'T.tmx');
});

test('a map\'s signature changes with its own things and settings, not with another map\'s', () => {
  const w = new World(); cmd.seedProject(w, 'Sig');
  const a = createFlatPlan(w, { name: 'A', width: 2000, height: 1000 }).result;
  const b = createFlatPlan(w, { name: 'B', width: 2000, height: 1000 }).result;
  const s0 = mapSig(w, a);
  assert.equal(mapSig(w, a), s0, 'the same map, the same signature');
  addThings(w, b, [{ kind: 'road', props: { cls: 'street' }, geom: [0, 0, 100, 0] }]);
  assert.equal(mapSig(w, a), s0, 'another map changed: this one\'s signature stays');
  addThings(w, a, [{ kind: 'road', props: { cls: 'street' }, geom: [0, 0, 100, 0] }]);
  assert.notEqual(mapSig(w, a), s0);
  assert.equal(mapSig(w, 'nothing'), '');
});

test('the service keeps a project\'s links: Edit in… copies the picture, a change on the disk is seen and claimed once', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mapmaker-linked-'));
  try {
    mkdirSync(join(dir, 'assets'));
    const asset = 'a'.repeat(24) + '.png';
    writeFileSync(join(dir, 'assets', asset), PNG);
    const st = new LinkStore(dir);
    assert.throws(() => st.edit({ asset: 'b'.repeat(24) + '.mp4', name: 'Film', thing: 't', space: 's' }), /Only pictures/);
    const l = st.edit({ asset, name: 'Old mill: north side', thing: 't1', space: 's1' });
    assert.equal(l.file, 'Old mill north side.png');
    assert.equal(l.dir, 'linked');
    assert.deepEqual(readFileSync(l.path), PNG);
    assert.deepEqual(l.now, l.wrote);
    // The same picture again: the same link; another picture's name taken: a number.
    assert.equal(st.edit({ asset, name: 'Old mill: north side', thing: 't1', space: 's1' }).id, l.id);
    assert.equal(st.edit({ asset, name: 'Old mill north side', thing: 't2', space: 's1' }).file, 'Old mill north side 2.png');
    // Saved in another program: seen as changed, taken by the first to claim it.
    writeFileSync(l.path, Buffer.concat([PNG, Buffer.from('x')]));
    const v = st.view(l.id);
    assert.equal(isFresh(v), true);
    assert.equal(st.claim(l.id, v.now!), true);
    assert.equal(st.claim(l.id, v.now!), false, 'a second window is told it is taken');
    assert.equal(isFresh(st.view(l.id)), false);
    // Not yet taken in when Edit in… is asked again with the map's older picture: the file saved there is not written over.
    writeFileSync(l.path, Buffer.concat([PNG, Buffer.from('yy')]));
    const asset2 = 'c'.repeat(24) + '.png';
    writeFileSync(join(dir, 'assets', asset2), PNG);
    st.edit({ asset: asset2, name: 'x', thing: 't1', space: 's1' });
    assert.equal(readFileSync(l.path).length, PNG.length + 2);
    // The file of a link, and nothing outside its folder.
    assert.equal(st.fileOf(l.id), l.path);
    assert.throws(() => st.fileOf(l.id, '../linked.json'), /Not a file/);
    assert.throws(() => st.fileOf(l.id, '.hidden'), /Not a file/);
    // A sending is linked only from the project's exports.
    assert.throws(() => st.send({ dir: tmpdir(), file: 'x.psd', space: 's', target: 'photoshop', across: 2000 }), /Only a file just sent/);
    st.remove(l.id);
    assert.equal(st.list().length, 1);
    assert.ok(existsSync(l.path), 'its file stays');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('programs: chosen only by path from the picker, named plainly, started with the file', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mapmaker-prog-'));
  try {
    assert.equal(programName('C:\\Program Files\\Adobe\\Photoshop.exe'), 'Photoshop');
    assert.equal(programName('/Applications/Krita.app'), 'Krita');
    assert.deepEqual(openWithCommand('darwin', '/Applications/Krita.app', '/p/a.png'), ['open', ['-a', '/Applications/Krita.app', '/p/a.png']]);
    assert.deepEqual(openWithCommand('win32', 'C:\\x\\Photoshop.exe', 'C:\\p\\a.png'), ['C:\\x\\Photoshop.exe', ['C:\\p\\a.png']]);
    const ps = new Programs(join(dir, '.programs.json'));
    const p = ps.add('/usr/bin/gimp');
    assert.equal(ps.add('/usr/bin/gimp').id, p.id);
    assert.equal(ps.list().length, 1);
    ps.remove(p.id);
    assert.equal(ps.list().length, 0);
    // A program that is there is started with the file; one that is not says so.
    const script = join(dir, 'paint.sh'), marker = join(dir, 'opened.txt');
    writeFileSync(script, `#!/bin/sh\necho "$1" > "${marker}"\n`); chmodSync(script, 0o755);
    assert.equal(await openWith(script, '/some/picture.png', 'linux'), null);
    for (let i = 0; i < 50 && !(existsSync(marker) && readFileSync(marker, 'utf8')); i++) await new Promise((r) => setTimeout(r, 20));
    assert.equal(readFileSync(marker, 'utf8').trim(), '/some/picture.png');
    assert.match(String(await openWith(join(dir, 'none'), '/p.png', 'linux')), /could not be started/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the service: links listed with their state, files read back, sent again into place, never over a file saved elsewhere', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mapmaker-linkhttp-'));
  const script = join(dir, 'paint.sh'), marker = join(dir, 'opened.txt');
  writeFileSync(script, `#!/bin/sh\necho "$1" > "${marker}"\n`); chmodSync(script, 0o755);
  let picked: string | null = script;
  const opened: string[] = [];
  const { server, registry } = createAppServer({ projectsDir: join(dir, 'p'), staticDir: dir, appVersion: 't', chooseProgram: async () => picked, openFile: async (f) => { opened.push(f); return null; } });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const root = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const j = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const r = await fetch(root + path, { method, headers: { 'content-type': 'application/json', ...headers }, body: body === undefined ? undefined : typeof body === 'string' || body instanceof Uint8Array ? body as BodyInit : JSON.stringify(body) });
    return { status: r.status, body: await r.json() as Record<string, unknown> & Array<Record<string, unknown>> };
  };
  try {
    const proj = await j('POST', '/api/projects', { name: 'Linked' });
    const pid = String(proj.body.id);
    const P = `/api/projects/${pid}`;
    const up = await fetch(`${root}${P}/assets?name=mill.png`, { method: 'POST', body: PNG });
    const asset = String((await up.json() as { file: string }).file);
    // Edit in…: made, opened in the computer's own program (the desktop app's opener), then in a chosen one.
    const l = (await j('POST', `${P}/linked`, { kind: 'edit', asset, name: 'Mill', thing: 'ft1', space: 'sp1' })).body;
    assert.equal(l.file, 'Mill.png');
    assert.equal((await j('POST', `${P}/linked/${l.id}/open`, {})).status, 200);
    assert.deepEqual(opened, [l.path]);
    const ch = await j('POST', '/api/programs/choose', {});
    assert.equal((ch.body.programs as unknown[]).length, 1);
    assert.equal((await j('POST', `${P}/linked/${l.id}/open`, { program: ch.body.chosen })).status, 200);
    for (let i = 0; i < 50 && !(existsSync(marker) && readFileSync(marker, 'utf8')); i++) await new Promise((r) => setTimeout(r, 20));
    assert.equal(readFileSync(marker, 'utf8').trim(), l.path);
    // Only Map Maker's own page starts programs: a page elsewhere is refused.
    assert.equal((await j('POST', `${P}/linked/${l.id}/open`, {}, { origin: 'http://evil.example' })).status, 403);
    assert.equal((await j('POST', '/api/programs/choose', {}, { origin: 'http://evil.example' })).status, 403);
    assert.equal((await j('POST', `${P}/linked/${l.id}/open`, { program: 'nope' })).status, 404);
    picked = null;
    assert.equal((await j('POST', '/api/programs/choose', {})).body.chosen, null, 'the picker closed: nothing chosen');
    // A script saves the picture: the list says it changed; the file is read back.
    writeFileSync(String(l.path), Buffer.concat([PNG, Buffer.from('painted')]));
    const list = (await j('GET', `${P}/linked`)).body;
    assert.equal(isFresh(list[0] as never), true);
    assert.equal((await j('POST', `${P}/linked/${l.id}/claim`, { now: list[0].now })).body.ok, true);
    const back = await fetch(`${root}${P}/linked/${l.id}/file`);
    assert.equal((await back.arrayBuffer()).byteLength, PNG.length + 7);
    assert.deepEqual(JSON.parse(back.headers.get('x-file-stat')!), statOf(String(l.path)));

    // A sending kept linked: a folder of the exports, its file watched.
    const s1 = (await j('POST', `${P}/send`, { name: 'Town' })).body;
    await fetch(`${root}${P}/send/${s1.job}?file=Town.psd&at=0`, { method: 'POST', body: new Uint8Array([1, 2, 3]) });
    await fetch(`${root}${P}/send/${s1.job}?file=Town.where.json&at=0`, { method: 'POST', body: '{}' });
    await j('DELETE', `${P}/send/${s1.job}`);
    const sl = (await j('POST', `${P}/linked`, { kind: 'send', dir: s1.dir, file: 'Town.psd', space: 'sp1', target: 'photoshop', across: 2000, sync: true, sig: 'abc' })).body;
    assert.equal(sl.sync, true);
    assert.equal(linkState(sl as never), 'ours');
    // Sent again into its folder: written beside, put in place at the end, its new state noted.
    const s2 = (await j('POST', `${P}/send`, { name: 'Town', link: sl.id, sig: 'def' })).body;
    assert.equal(s2.dir, s1.dir);
    await fetch(`${root}${P}/send/${s2.job}?file=Town.psd&at=0`, { method: 'POST', body: new Uint8Array([4, 5, 6, 7]) });
    await fetch(`${root}${P}/send/${s2.job}?file=layers/01 a.png&at=0`, { method: 'POST', body: new Uint8Array([9]) });
    assert.deepEqual([...readFileSync(join(String(s1.dir), 'Town.psd'))], [1, 2, 3], 'not in place before the end');
    const e2 = (await j('DELETE', `${P}/send/${s2.job}`)).body;
    assert.deepEqual([...readFileSync(join(String(s1.dir), 'Town.psd'))], [4, 5, 6, 7]);
    assert.ok(existsSync(join(String(s1.dir), 'layers', '01 a.png')));
    const after = e2.link as Record<string, unknown>;
    assert.equal(after.sig, 'def');
    assert.equal(linkState(after as never), 'ours');
    // Saved in Photoshop since: kept in sync does not write over it; Send again does when asked.
    writeFileSync(join(String(s1.dir), 'Town.psd'), new Uint8Array([8, 8, 8, 8, 8]));
    utimesSync(join(String(s1.dir), 'Town.psd'), new Date(), new Date(Date.now() + 5000));
    const refused = await j('POST', `${P}/send`, { name: 'Town', link: sl.id });
    assert.equal(refused.status, 409);
    assert.equal(refused.body.code, 'saved-elsewhere');
    const s3 = (await j('POST', `${P}/send`, { name: 'Town', link: sl.id, force: true })).body;
    assert.equal(s3.dir, s1.dir);
    await j('DELETE', `${P}/send/${s3.job}`);
    // The where-file beside it is read back by name.
    assert.equal((await fetch(`${root}${P}/linked/${sl.id}/file?name=Town.where.json`)).status, 200);
    assert.equal((await fetch(`${root}${P}/linked/${sl.id}/file?name=..%2Flinked.json`)).status, 400);
    assert.equal((await j('PATCH', `${P}/linked/${sl.id}`, { sync: false })).body.sync, false);
    assert.equal((await j('DELETE', `${P}/linked/${sl.id}`)).status, 200);
    assert.equal(((await j('GET', `${P}/linked`)).body as unknown[]).length, 1);
  } finally { registry.closeAll(); server.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('a PSD kept linked, brought back twice: the layer added comes back in place; again, only what is new, and a layer painted further replaces its picture', () => {
  const w = new World(); cmd.seedProject(w, 'Round');
  const id = createFlatPlan(w, { name: 'Lowtown', width: 6000, height: 3000 }).result;
  addThings(w, id, [{ kind: 'road', props: { cls: 'street' }, geom: [-500, 0, 500, 0] }]);
  const f = flatOf(w.get('map_space', id))!;
  const [W, H] = sendSize(f, 600);
  const px = (x0: number, y0: number, x1: number, y1: number) => { const d = new Uint8ClampedArray(W * H * 4); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) d[(y * W + x) * 4 + 3] = 255; return d; };
  const where = readWhere(whereFile(w, id, W, H, [{ group: 'Roads', name: 'Roads and streets', blend: 'normal', hidden: false }], 'photoshop'))!;
  const read = (layers: Parameters<typeof psdOf>[2]) => withWhere(psdBrought(readPsd(psdOf(W, H, layers, new Uint8ClampedArray(W * H * 4)), { useImageData: true, skipCompositeImageData: true, skipThumbnail: true }) as { width: number; height: number; children?: PsdNode[] }, 'Lowtown.psd'), where);
  const sent = { group: 'Roads', name: 'Roads and streets', blend: 'normal' as const, hidden: false, data: px(0, 140, W, 160) };
  // First save in Photoshop: a layer "Fields" painted. Nothing brought before: all of it offered, the sent layer left out.
  const b1 = read([sent, { group: 'Painted', name: 'Fields', blend: 'normal', hidden: false, data: px(100, 50, 160, 80) }]);
  const r1 = sinceBrought(b1, undefined, () => true);
  assert.equal(r1.b, b1);
  assert.deepEqual(bringRows(r1.b).filter((r) => !r.fromMap).map((r) => r.source), ['Painted › Fields']);
  // It came in (as Bring in places it): noted.
  const fields = b1.layers[1].shapes[0];
  const before = { shapes: [shapeSig(fields)], pics: { 'Painted › Fields': { hash: shapeSig(fields), thing: 'ft-fields' } } };
  const at1 = repaintPlace(fields, exactPlace(b1)!);
  assert.ok(near(at1.geom[0], -1700, 1) && near(at1.geom[1], 850, 1) && near(at1.w, 600, 1), JSON.stringify(at1));
  // Saved again, unchanged: nothing new.
  const r2 = sinceBrought(read([sent, { group: 'Painted', name: 'Fields', blend: 'normal', hidden: false, data: px(100, 50, 160, 80) }]), before, () => true);
  assert.deepEqual(r2.b.layers.map((l) => l.name), ['Roads › Roads and streets'], 'only the sent layer, left out by its where-file');
  assert.deepEqual(bringRows(r2.b).filter((r) => !r.fromMap), []);
  assert.equal(r2.left, 1);
  // Saved again: Fields painted further (wider), and a new layer "Woods": Woods offered; Fields put in place of its picture.
  const b3 = read([sent, { group: 'Painted', name: 'Fields', blend: 'normal', hidden: false, data: px(100, 50, 200, 80) }, { group: 'Painted', name: 'Woods', blend: 'normal', hidden: false, data: px(300, 200, 340, 260) }]);
  const r3 = sinceBrought(b3, before, (t) => t === 'ft-fields');
  assert.deepEqual(bringRows(r3.b).filter((r) => !r.fromMap).map((r) => r.source), ['Painted › Woods']);
  assert.equal(r3.repaint.length, 1);
  assert.equal(r3.repaint[0].thing, 'ft-fields');
  const at3 = repaintPlace(r3.repaint[0].shape, exactPlace(b3)!);
  // 100 to 200 px across (10 m a pixel): middle at -3000 + 150 × 10, 1,000 m wide, in place within a pixel.
  assert.ok(near(at3.geom[0], -1500, 10) && near(at3.geom[1], 850, 10) && near(at3.w, 1000, 10) && near(at3.h, 300, 10), JSON.stringify(at3));
  // Its picture no longer on the map: Fields painted further is offered as new instead.
  const r4 = sinceBrought(b3, before, () => false);
  assert.deepEqual(bringRows(r4.b).filter((r) => !r.fromMap).map((r) => r.source), ['Painted › Fields', 'Painted › Woods']);
});
