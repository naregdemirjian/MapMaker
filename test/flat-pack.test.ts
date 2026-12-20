// Packs, more (D646): a map saved as a start and used for new maps, here and in another project through a pack; the
// files pictures and picture patterns use found for the pack; pictures in the library; old packs still read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { flatOf, addThings, thingCount, thingsOf } from '../src/domain/flat.ts';
import { heightsOf } from '../src/domain/flat-ground.ts';
import { createFlatStart } from '../src/domain/flat-starts.ts';
import { addKind, changeKind, kindsOf, packOf, packFrom, importPack } from '../src/domain/flat-kinds.ts';
import { makeLookFor } from '../src/domain/flat-looks.ts';
import { saveStamp, stampOf } from '../src/domain/flat-stamps.ts';
import { copyMap, deleteMap } from '../src/domain/map-ops.ts';
import { saveStart, myStarts, startById, createFromStart, deleteStart, savePicture, myPictures, deletePicture, packFileNames, assetNamesIn, mapFiles, startFrom } from '../src/domain/flat-pack.ts';

const PIC = '0123456789abcdef01234567.png', TILE = 'fedcba9876543210fedcba98.jpg';
/** A town: island ground, a picture, a lake, many houses kept by the square kilometre, a kind and a look of its own. */
function town() {
  const w = new World(); cmd.seedProject(w, 'Home');
  const id = createFlatStart(w, { name: 'Harbour', width: 3000, height: 2000 }, 'island', 4).result;
  const tiles = addKind(w, 'area', 'Tiled yard', { from: 'yard', settings: { pattern: 'picture', tile: TILE, spacing: 12 } }).result;
  addThings(w, id, [
    { kind: 'picture', props: { file: PIC, on: 'ground', w: 80, h: 60 }, geom: [100, 50] },
    { kind: 'lake', props: {}, geom: [-300, -200, -200, -200, -200, -100] },
    { kind: 'area', props: { cover: tiles }, geom: [0, 0, 100, 0, 100, 100] },
  ]);
  const houses = Array.from({ length: 50 }, (_, i) => ({ kind: 'building' as const, props: { cls: 'house' }, geom: [i * 20 - 500, 0, i * 20 - 490, 0, i * 20 - 490, 10, i * 20 - 500, 10] }));
  addThings(w, id, houses, 'Houses', { packed: true });
  const look = makeLookFor(w, id, 'Sunset', 'old', { paper: '#f0d0a0' }).result;
  return { w, id, tiles, look };
}

test('a map saved as a start makes new maps like it: size, look, ground, things, its kinds; one undo each', () => {
  const { w, id, look } = town();
  const before = thingCount(w, id), hs = heightsOf(w, id)!;
  const sid = saveStart(w, id, '  Harbour  town ').result;
  const list = myStarts(w);
  assert.deepEqual(list.map((x) => [x.name, x.w, x.h, x.n]), [['Harbour town', 3000, 2000, before]]);
  const start = startById(w, sid)!;
  assert.equal(start.chunks.length > 0, true, 'the houses kept by the square kilometre go with it');
  const made = createFromStart(w, { name: 'Second harbour', startName: 'Harbour town' }, start);
  const nid = made.result, f = flatOf(w.get('map_space', nid))!;
  assert.equal(made.label, 'Create flat map "Second harbour": Harbour town');
  assert.deepEqual([f.width, f.height, f.look, f.own, f.step], [3000, 2000, 'old', look, 'ground']);
  assert.equal(thingCount(w, nid), before);
  assert.deepEqual(Array.from(heightsOf(w, nid)!.h), Array.from(hs.h), 'the same ground');
  // The two go their own ways: a thing added to the new one leaves the first as it was.
  addThings(w, nid, [{ kind: 'symbol', props: {}, geom: [0, 0] }]);
  assert.equal(thingCount(w, id), before);
  // Saved again under the same name: written over, not doubled.
  saveStart(w, id, 'harbour TOWN');
  assert.equal(myStarts(w).length, 1);
  // Undone: the new map and all it holds gone.
  const rows = () => [w.rows('flat_thing').length, w.rows('flat_chunk').length, w.rows('flat_tile').length, w.all('map_space').length];
  const before2 = rows();
  const again = createFromStart(w, { name: 'Third' }, start);
  w.applyDiffs(invertDiffs(again.diffs));
  assert.deepEqual(rows(), before2);
  deleteStart(w, sid);
  assert.equal(myStarts(w).length, 0);
});

test('a start travels in a pack to another project, with its kinds and look; the files it names are found', () => {
  const { w, id, tiles, look } = town();
  changeKind(w, 'area', 'wood', { fill: '#123456' });
  saveStart(w, id, 'Harbour');
  savePicture(w, 'Crest', PIC, 80, 60);
  const pack = JSON.parse(JSON.stringify(packOf(w, 'Towns')));
  assert.deepEqual(packFileNames(pack).sort(), [PIC, TILE].sort());
  assert.deepEqual(mapFiles(w, id).sort(), [PIC, TILE].sort());
  const read = packFrom(pack)!;
  assert.equal(read.version, 1, 'no files yet: read as before');
  const other = new World(); cmd.seedProject(other, 'Other');
  importPack(other, read);
  const st = myStarts(other);
  assert.equal(st.length, 1);
  assert.equal(myPictures(other)[0].file, PIC);
  // Used there: a map like the first, the kind with the picture pattern and the look there too.
  const nid = createFromStart(other, { name: 'Abroad' }, startById(other, st[0].id)!).result;
  assert.equal(thingCount(other, nid), thingCount(w, id));
  assert.equal(kindsOf(other).get('area', tiles).tile, TILE);
  assert.equal(flatOf(other.get('map_space', nid))!.own, look);
  // A start used in a project without the pack's kinds (from the shared library alone): its kinds come with it.
  const third = new World(); cmd.seedProject(third, 'Third');
  const s3 = startFrom(JSON.parse(JSON.stringify(startById(w, myStarts(w)[0].id))))!;
  const n3 = createFromStart(third, { name: 'Alone' }, s3).result;
  assert.equal(kindsOf(third).get('area', 'wood').fill, '#123456', 'an app\'s kind as the start had it, where the project never changed it');
  assert.equal(kindsOf(third).get('area', tiles).name, 'Tiled yard');
  assert.equal(flatOf(third.get('map_space', n3))!.own, look);
  assert.equal(thingsOf(third, n3).find((t) => t.kind === 'picture')!.props.file, PIC);
});

test('pack version 2 keeps its files; an old pack (version 1) is read as before; bad files are left out', () => {
  const old = packFrom({ kind: 'mapmaker-pack', version: 1, name: 'Old', kinds: [{ block: 'road', id: 'lane2', name: 'Lane', settings: { width: 3 } }], saved: [{ block: 'stamp', id: 'well', name: 'Well', props: { n: 1, w: 2, h: 2, things: [] } }] })!;
  assert.deepEqual([old.version, old.kinds.length, old.saved!.length, old.files], [1, 1, 1, undefined]);
  const v2 = packFrom({ kind: 'mapmaker-pack', version: 2, name: 'New', kinds: [], saved: [], files: [{ name: PIC, data: 'iVBORw0KGgo=' }, { name: '../evil.png', data: 'AAAA' }, { name: TILE, data: '' }] })!;
  assert.deepEqual([v2.version, v2.files!.map((f) => f.name)], [2, [PIC]]);
  assert.deepEqual(assetNamesIn(`{"x":"\\"file\\":\\"${PIC}\\"","y":"${PIC}","z":"abc.png"}`), [PIC]);
  assert.equal(startFrom({ w: 0, h: 10, flat: {} }), null);
});

test('pictures kept in the library: listed, renamed when kept again, taken out', () => {
  const w = new World(); cmd.seedProject(w, 'P');
  const a = savePicture(w, 'Crest', PIC, 80, 60).result;
  savePicture(w, 'Coat of arms', PIC);
  assert.deepEqual(myPictures(w).map((p) => [p.id, p.name, p.file]), [[a, 'Coat of arms', PIC]]);
  assert.throws(() => savePicture(w, ' ', PIC));
  deletePicture(w, a);
  assert.equal(myPictures(w).length, 0);
});

test('a copied map keeps its things kept by the square kilometre; a deleted map takes them with it', () => {
  const { w, id } = town();
  const n = thingCount(w, id);
  const c = copyMap(w, id).result;
  assert.equal(thingCount(w, c), n, 'the copy has the houses too');
  deleteMap(w, c);
  assert.equal(w.rows('flat_chunk').filter((r) => r.space_id === c).length, 0);
  assert.equal(thingCount(w, id), n);
});

test('a stamp with a picture names its file for the pack', () => {
  const { w, id } = town();
  const pic = thingsOf(w, id).find((t) => t.kind === 'picture')!;
  saveStamp(w, 'Crest stamp', stampOf(w, [pic.id]));
  const pack = packOf(w, 'S');
  pack.saved = pack.saved!.filter((x) => x.block === 'stamp');
  pack.kinds = [];
  assert.deepEqual(packFileNames(pack), [PIC]);
});
