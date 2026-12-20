// Send to… a game engine (D638): the grey PNGs read back, the heights and Unreal's numbers, the masks' shapes, the
// Tiled map's objects in pixels with their numbers, and its TMX and JSON forms.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, addThings, setFlat, flatOf, type NewThing } from '../src/domain/flat.ts';
import { applyRecipe, heightsOf, heightAt } from '../src/domain/flat-ground.ts';
import { greyPng, raw16, tmxOf, tmjOf } from '../src/export/game.ts';
import { gameHeights, unrealScale, gameMasks, gameObjects, gameMap, gameNotes, gameFlat, GAME_HEIGHTS } from '../src/presentation/flat-game.ts';
import { SEND_TARGETS, sendSize, whereFile, sendLayers } from '../src/presentation/flat-send.ts';

/** A greyscale PNG read back by hand: its size, depth and values (every filter undone). */
function readGrey(png: Uint8Array): { w: number; h: number; bits: number; values: number[] } {
  const v = new DataView(png.buffer, png.byteOffset, png.byteLength);
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  let at = 8, w = 0, h = 0, bits = 0, type = -1;
  const idat: Uint8Array[] = [];
  while (at < png.length) {
    const len = v.getUint32(at), kind = String.fromCharCode(...png.subarray(at + 4, at + 8)), data = png.subarray(at + 8, at + 8 + len);
    if (kind === 'IHDR') { w = v.getUint32(at + 8); h = v.getUint32(at + 12); bits = png[at + 16]; type = png[at + 17]; }
    if (kind === 'IDAT') idat.push(data);
    at += 12 + len;
  }
  assert.equal(type, 0, 'greyscale');
  const raw = inflateSync(Buffer.concat(idat)), bpp = bits / 8, stride = w * bpp, out = new Uint8Array(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[y * stride + x - bpp] : 0, b = y ? out[(y - 1) * stride + x] : 0, c = x >= bpp && y ? out[(y - 1) * stride + x - bpp] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const pred = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f];
      out[y * stride + x] = (raw[y * (stride + 1) + 1 + x] + pred) & 0xff;
    }
  }
  const values: number[] = [];
  for (let i = 0; i < w * h; i++) values.push(bits === 16 ? (out[2 * i] << 8) | out[2 * i + 1] : out[i]);
  return { w, h, bits, values };
}

const rect = (x0: number, y0: number, x1: number, y1: number) => [x0, y0, x1, y0, x1, y1, x0, y1];
const THINGS: NewThing[] = [
  { kind: 'building', name: 'The hall', props: { cls: 'hall', height: 20, built: 1850, gone: 1990 }, geom: rect(0, 0, 10, 10) },
  { kind: 'road', name: 'High Street', props: { cls: 'street', straight: true }, geom: [-50, -20, 100, -20] },
  { kind: 'road', props: { cls: 'wall', height: 6 }, geom: [-50, 40, 0, 40, 0, 80] },
  { kind: 'area', props: { cover: 'park' }, geom: rect(-80, -80, -40, -40) },
  { kind: 'area', props: { cover: 'wood' }, geom: rect(100, 100, 180, 180) },
  { kind: 'lake', name: 'The pond', props: {}, geom: rect(50, 50, 80, 80) },
  { kind: 'river', props: { source: 2, mouth: 9 }, geom: [-150, 150, -100, 100, -90, 20] },
  { kind: 'name', name: 'Old Town', props: { cls: 'district' }, geom: [5, 5] },
];
function town() {
  const w = new World();
  cmd.seedProject(w, 'P');
  const sp = createFlatPlan(w, { name: 'Town', width: 400, height: 200, ground: true }).result;
  applyRecipe(w, sp, 'coast-south', 2, 30);
  addThings(w, sp, THINGS, 'A town');
  return { w, sp };
}

test('grey PNGs of 8 and 16 bits read back to the same values; the raw file is little-endian', async () => {
  const v16 = new Uint16Array([0, 1, 255, 256, 65535, 32768, 12345, 40000, 7, 65534, 300, 299]);
  const p = readGrey(await greyPng(4, 3, v16, 16));
  assert.deepEqual([p.w, p.h, p.bits], [4, 3, 16]);
  assert.deepEqual(p.values, [...v16]);
  const v8 = new Uint8Array([0, 255, 1, 254, 128, 3]);
  assert.deepEqual(readGrey(await greyPng(3, 2, v8, 8)).values, [...v8]);
  assert.deepEqual([...raw16(new Uint16Array([0x1234, 0xffee]))], [0x34, 0x12, 0xee, 0xff]);
  await assert.rejects(greyPng(2, 2, new Uint16Array(3), 16));
});

test('the heights: the ground\'s own cells exactly, or a square whose corners are the map\'s; Unreal\'s numbers give them back', async () => {
  const { w, sp } = town();
  const f = flatOf(w.get('map_space', sp))!, hs = heightsOf(w, sp, null)!;
  const own = gameHeights(hs, f, 0);
  assert.deepEqual([own.width, own.height], [hs.cols, hs.rows]);
  assert.ok(Math.abs(own.min - hs.min) < 1e-6 && Math.abs(own.max - hs.max) < 1e-6);
  const back = (g: typeof own, i: number) => g.min + (g.values[i] / 65535) * (g.max - g.min);
  let worst = 0;
  for (let i = 0; i < hs.h.length; i++) worst = Math.max(worst, Math.abs(back(own, i) - hs.h[i]));
  assert.ok(worst <= (hs.max - hs.min) / 65535 + 1e-4, `within a step: ${worst}`);
  // The PNG holds exactly these values.
  assert.deepEqual(readGrey(await greyPng(own.width, own.height, own.values, 16)).values, [...own.values]);
  // An Unreal square: corners on the map's corners.
  const u = gameHeights(hs, f, 1009);
  assert.deepEqual([u.width, u.height, u.spacing[0], u.spacing[1]], [1009, 1009, 400 / 1008, 200 / 1008]);
  const at = (c: number, r: number) => back(u, r * 1009 + c);
  for (const [c, r, x, y] of [[0, 0, -200, 100], [1008, 1008, 200, -100], [504, 504, 0, 0], [252, 800, -100, -100 + 200 * (208 / 1008)]]) assert.ok(Math.abs(at(c, r) - heightAt(hs, x, y)) < 0.01, `${c},${r}`);
  // Unreal reads v as (v − 32768) / 128 × Z cm above its place.
  const s = unrealScale(u), cm = (v: number) => s.locationZ + ((v - 32768) / 128) * s.z;
  assert.ok(Math.abs(cm(0) / 100 - u.min) < 1e-6 && Math.abs(cm(65535) / 100 - u.max) < 1e-6);
  assert.ok(Math.abs(s.x - 40000 / 1008) < 1e-9);
  // Even ground: all black, no division by nothing.
  const even = gameHeights({ ...hs, h: new Float32Array(hs.h.length).fill(12) }, f, 0);
  assert.ok(even.values.every((x) => x === 0) && even.min === 12 && even.max === 12);
  assert.ok(GAME_HEIGHTS.some((x) => x.id === 2017) && GAME_HEIGHTS.some((x) => x.id === 2049) && GAME_HEIGHTS[0].id === 0);
});

test('the masks: each land cover by name, water (lakes, rivers, the sea below its level), roads without walls; hidden layers left out', () => {
  const { w, sp } = town();
  const m = gameMasks(w, sp, null);
  assert.deepEqual(m.map((x) => `${x.name} ${x.rings.length} ${x.lines.length}`), ['Park 1 0', 'Wood 1 0', 'Water 2 0', 'Roads and paths 0 1']);
  assert.equal(m.find((x) => x.name === 'Water')!.sea, 0, 'the coast falls below the sea');
  assert.ok(m.find((x) => x.name === 'Water')!.rings[1].length > 8, 'a river between its banks');
  const f = flatOf(w.get('map_space', sp))!, land = f.layers.find((l) => l.group === 'land')!;
  setFlat(w, sp, { layers: f.layers.map((l) => (l.id === land.id ? { ...l, hidden: true } : l)) });
  assert.deepEqual(gameMasks(w, sp, null).map((x) => x.name), ['Water', 'Roads and paths']);
});

test('the Tiled map: objects by kind in the picture\'s pixels, with names, heights, years and the ground under them; TMX and JSON alike', () => {
  const { w, sp } = town();
  const W = 800, H = 400; // 0.5 m a pixel
  const { layers, things } = gameObjects(w, sp, 1900, W);
  assert.equal(things, 8);
  assert.deepEqual(layers.map((l) => l.name), ['Areas: Park', 'Areas: Wood', 'Buildings: Hall', 'Lines: Street', 'Lines: Wall', 'Names', 'Water: Lakes', 'Water: Rivers']);
  const hall = layers.find((l) => l.name === 'Buildings: Hall')!.objects[0];
  assert.equal(hall.name, 'The hall'); assert.equal(hall.type, 'Hall'); assert.equal(hall.shape, 'polygon');
  assert.deepEqual(hall.points, [400, 200, 420, 200, 420, 180, 400, 180]);
  const p = (n: string) => hall.properties.find((x) => x.name === n)?.value;
  assert.deepEqual([p('height_m'), p('built'), p('gone')], [20, 1850, 1990]);
  assert.equal(typeof p('ground_m'), 'number');
  assert.equal(hall.properties.find((x) => x.name === 'built')!.type, 'int');
  assert.equal(layers.find((l) => l.name === 'Names')!.objects[0].shape, 'point');
  assert.equal(layers.find((l) => l.name === 'Water: Lakes')!.objects[0].type, 'Lake');
  // Gone by 2000.
  assert.ok(!gameObjects(w, sp, 2000, W).layers.some((l) => l.name === 'Buildings: Hall'));
  const map = gameMap({ world: w, spaceId: sp, year: 1900, width: W, height: H, picture: 'Town.png', masks: [{ name: 'Park', file: 'masks/Park.png' }], heights: null, objects: layers });
  const j = JSON.parse(tmjOf(map));
  assert.deepEqual([j.type, j.version, j.orientation, j.width, j.height, j.tilewidth, j.infinite, j.tilesets.length], ['map', '1.10', 'orthogonal', 32, 16, 25, false, 0]);
  assert.deepEqual(j.layers.map((l: { type: string }) => l.type), ['imagelayer', ...layers.map(() => 'objectgroup'), 'group']);
  assert.equal(j.layers[0].image, 'Town.png');
  const ids = j.layers.flatMap((l: { id: number; layers?: Array<{ id: number }> }) => [l.id, ...(l.layers ?? []).map((x) => x.id)]);
  assert.deepEqual(ids, ids.map((_: number, i: number) => i + 1)); assert.equal(j.nextlayerid, ids.length + 1);
  const jh = j.layers.find((l: { name: string }) => l.name === 'Buildings: Hall').objects[0];
  assert.deepEqual([jh.x, jh.y, jh.polygon[2]], [400, 200, { x: 20, y: -20 }]);
  assert.equal(j.nextobjectid, things + 1);
  assert.ok(j.properties.some((x: { name: string; value: number }) => x.name === 'metres_per_pixel' && x.value === 0.5));
  const tmx = tmxOf(map);
  assert.match(tmx, /^<\?xml version="1.0" encoding="UTF-8"\?>\n<map version="1.10" orientation="orthogonal" renderorder="right-down" width="32" height="16" tilewidth="25" tileheight="25" infinite="0" nextlayerid="12" nextobjectid="9">/);
  assert.match(tmx, /<object id="\d+" name="The hall" type="Hall" x="400" y="200">/);
  assert.match(tmx, /<polygon points="0,0 20,0 20,-20 0,-20"\/>/);
  assert.match(tmx, /<property name="built" type="int" value="1850"\/>/);
  assert.match(tmx, /<group id="10" name="Masks" visible="0">\n  <imagelayer id="11" name="Park" visible="0">/);
  // Markup in a name stays text.
  addThings(w, sp, [{ kind: 'name', name: 'A <b>"&</b>', props: {}, geom: [0, 0] }]);
  const t2 = tmxOf(gameMap({ world: w, spaceId: sp, year: null, width: W, height: H, picture: 'x.png', masks: [], heights: null, objects: gameObjects(w, sp, null, W).layers }));
  assert.ok(t2.includes('name="A &lt;b&gt;&quot;&amp;&lt;/b&gt;"') && !t2.includes('<b>'));
});

test('Send to… offers a game engine; its picture is the map alone; the note names the numbers', () => {
  const { w, sp } = town();
  assert.ok(SEND_TARGETS.some((t) => t.id === 'game'));
  setFlat(w, sp, { sheet: { on: true } });
  const f = flatOf(w.get('map_space', sp))!;
  assert.deepEqual(sendSize(gameFlat(f), 4000), [4000, 2000]);
  assert.notDeepEqual(sendSize(f, 4000), [4000, 2000]);
  const where = JSON.parse(whereFile(w, sp, 4000, 2000, [], 'game', new Date(0)));
  assert.deepEqual([where.top_left_corner_m, where.metres_per_pixel], [[-200, 100], 0.1]);
  assert.ok(sendLayers(w, sp).some((l) => l.only.part === 'sheet'), 'the other targets still send the sheet');
  const hs = heightsOf(w, sp, null)!, g = gameHeights(hs, f, 2017);
  const note = gameNotes({ title: 'Town', name: 'Town', width: 4000, height: 2000, mpp: 0.1, heights: g, masks: [{ name: 'Park', file: 'masks/Park.png' }], things: 8 });
  assert.match(note, /Scale X 19\.841, Y 9\.921/);
  assert.match(note, /Import Raw\.\.\. > heights\.raw: Depth 16 bit, Width 2017, Height 2017/);
  assert.match(note, /Unity wants 513/);
  assert.doesNotMatch(note, /Unreal likes/);
});
