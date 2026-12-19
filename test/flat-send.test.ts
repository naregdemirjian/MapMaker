// Send to… (D384): the layers a flat map sends, its size and camera, the where-file, the PSD read back, the SVG's
// layers and the scripts for Illustrator and After Effects.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readPsd, initializeCanvas } from 'ag-psd';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, addThings, addLayer, flatOf, setFlat, radiusOf, flatFit } from '../src/domain/flat.ts';
import { flatWholeCamera } from '../src/presentation/poster.ts';
import { applyRecipe } from '../src/domain/flat-ground.ts';
import { makeView, flatCamera } from '../src/render-engine/camera.ts';
import { zoomViewerPage } from '../src/export/zoom-viewer.ts';
import { planXform } from '../src/render-engine/flat-draw.ts';
import { sendLayers, sendSize, sendCamera, whereFile, psdOf, svgOf, opaqueBox, afterEffectsScript, ILLUSTRATOR_SCRIPT, webPins, SEND_TARGETS } from '../src/presentation/flat-send.ts';

// (Reading a PSD back in Node: pixels as plain arrays, no canvas.)
initializeCanvas(() => { throw new Error('no canvas in the tests'); }, (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4), colorSpace: 'srgb' }) as unknown as ImageData);

const town = () => {
  const w = new World(); cmd.seedProject(w, 'Send');
  const id = createFlatPlan(w, { name: 'Lowtown', width: 6000, height: 3000, ground: true }).result;
  applyRecipe(w, id, 'valley', 3, 80);
  addThings(w, id, [
    { kind: 'road', name: 'High Street', props: { cls: 'street' }, geom: [-500, 0, 500, 0] },
    { kind: 'lake', props: {}, geom: [0, 0, 100, 0, 100, 100, 0, 100] },
    { kind: 'name', name: 'Lowtown', props: { nk: 'town' }, geom: [0, 200] },
  ]);
  return { w, id };
};

test('the layers sent: groups bottom first, the ground in parts, only layers with something on them', () => {
  const { w, id } = town();
  const ls = sendLayers(w, id);
  const groups = [...new Set(ls.map((l) => l.group))];
  assert.deepEqual(groups, ['Ground', 'Water', 'Districts and owners', 'Roads', 'Names', 'Sheet']);
  assert.deepEqual(ls.filter((l) => l.group === 'Ground').map((l) => l.name), ['Paper', 'Colours by height', 'Hill shading', 'Contours', 'Heights']);
  assert.equal(ls.find((l) => l.name === 'Hill shading')!.blend, 'multiply');
  assert.ok(ls.some((l) => l.name === 'Along roads and rivers'), 'the street\'s name has a layer of its own');
  // A hidden layer goes, hidden; contours switched off go hidden.
  const f = flatOf(w.get('map_space', id))!;
  const names = f.layers.find((l) => l.group === 'names')!;
  setFlat(w, id, { layers: f.layers.map((l) => (l.id === names.id ? { ...l, hidden: true } : l)), ground: { ...f.ground!, contours: false } });
  const ls2 = sendLayers(w, id);
  assert.equal(ls2.find((l) => l.only.layer === names.id)!.hidden, true);
  assert.equal(ls2.find((l) => l.name === 'Contours')!.hidden, true);
  // A second layer of roads, empty: not sent.
  addLayer(w, id, 'roads', 'Lanes');
  assert.equal(sendLayers(w, id).filter((l) => l.group === 'Roads').length, 1);
});

test('the size, the camera that shows the map edge to edge, and the where-file', () => {
  const { w, id } = town();
  const sp = w.get('map_space', id)!, f = flatOf(sp)!;
  const [W, H] = sendSize(f, 4000);
  assert.deepEqual([W, H], [4000, 2000]);
  const R = radiusOf(sp), x = planXform(makeView(sendCamera(f, R, W), W, H), R);
  assert.ok(Math.abs(x.a - W / f.width) < 1e-9 && Math.abs(x.e - W / 2) < 1e-6 && Math.abs(x.f - H / 2) < 1e-6, JSON.stringify(x));
  const where = JSON.parse(whereFile(w, id, W, H, sendLayers(w, id), 'photoshop', new Date(0)));
  assert.equal(where.metres_per_pixel, 1.5);
  assert.deepEqual(where.top_left_corner_m, [-3000, 1500]);
  assert.deepEqual(where.pixels, [4000, 2000]);
  assert.equal(where.layers[2].blend, 'multiply');
  // With the sheet on (D386): the picture takes in its paper, title, scale bar and legend; the where-file says so.
  setFlat(w, id, { sheet: { on: true } });
  const fs = flatOf(w.get('map_space', id))!, [W2, H2] = sendSize(fs, 4000);
  assert.deepEqual([W2, H2], [4000, Math.round((4218 / 6840) * 4000)]);
  const x2 = planXform(makeView(sendCamera(fs, R, W2), W2, H2), R);
  assert.ok(Math.abs(x2.e - 3420 * x2.a) < 0.01 && Math.abs(x2.f - 2172 * x2.a) < 0.5, `the sheet's top left corner at the picture's: ${JSON.stringify(x2)}`);
  const where2 = JSON.parse(whereFile(w, id, W2, H2, sendLayers(w, id), 'photoshop', new Date(0)));
  assert.deepEqual(where2.top_left_corner_m.map(Math.round), [-3420, 2172]);
  assert.equal(where2.metres_per_pixel, 6840 / 4000);
});

test('a poster of the whole flat map: its sheet fills the paper; any other view as on the screen (D386)', () => {
  const { w, id } = town();
  setFlat(w, id, { sheet: { on: true } });
  const sp = w.get('map_space', id)!, f = flatOf(sp)!, R = radiusOf(sp);
  const whole = { ...flatCamera(), ...flatFit(f, R, 1916, 1118) };
  const cam = flatWholeCamera(w, { spaceId: id, camera: whole, screen: [1916, 1118] }, [3508, 2480])!;
  assert.ok(cam, 'seen whole');
  const x = planXform(makeView(cam, 3508, 2480), R);
  // (The sheet 6,840 × 4,218 m: its width the tighter, 98.5 % of 3,508 pixels.)
  assert.ok(Math.abs(6840 * x.a - 0.985 * 3508) < 0.5, `${6840 * x.a}`);
  assert.equal(flatWholeCamera(w, { spaceId: id, camera: { ...whole, zoom: whole.zoom + 1 }, screen: [1916, 1118] }, [3508, 2480]), null, 'zoomed in: as on the screen');
});

test('the PSD: a folder for each group, layers trimmed in place, blends and hidden kept, read back', () => {
  const W = 40, H = 20, px = (x0: number, y0: number, x1: number, y1: number) => { const d = new Uint8ClampedArray(W * H * 4); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) d.set([200, 100, 50, 255], (y * W + x) * 4); return d; };
  const full = px(0, 0, W, H);
  assert.deepEqual(opaqueBox(px(5, 3, 12, 9), W, H), [5, 3, 12, 9]);
  assert.equal(opaqueBox(new Uint8ClampedArray(W * H * 4), W, H), null);
  const bytes = psdOf(W, H, [
    { group: 'Ground', name: 'Paper', blend: 'normal', hidden: false, data: full },
    { group: 'Ground', name: 'Hill shading', blend: 'multiply', hidden: false, data: full },
    { group: 'Roads', name: 'Roads and streets', blend: 'normal', hidden: true, data: px(5, 3, 12, 9) },
    { group: 'Names', name: 'Empty', blend: 'normal', hidden: false, data: new Uint8ClampedArray(W * H * 4) },
  ], full);
  const psd = readPsd(bytes.buffer as ArrayBuffer, { useImageData: true, skipThumbnail: true });
  assert.equal(psd.width, W);
  assert.deepEqual(psd.children!.map((g) => g.name), ['Ground', 'Roads'], 'groups bottom first; an empty group left out');
  const [ground, roads] = psd.children!;
  assert.deepEqual(ground.children!.map((l) => [l.name, l.blendMode]), [['Paper', 'normal'], ['Hill shading', 'multiply']]);
  const r = roads.children![0];
  assert.deepEqual([r.left, r.top, r.right, r.bottom, r.hidden], [5, 3, 12, 9, true]);
  assert.equal(r.imageData!.data[0], 200);
});

test('the SVG: groups as layers, their layers as sublayers, hidden and multiply kept; the scripts', () => {
  const svg = svgOf(100, 50, 'Lowtown & Co', [
    { group: 'Ground', name: 'Hill shading', blend: 'multiply', hidden: false, defs: '', body: '<rect width="1" height="1"/>' },
    { group: 'Ground', name: 'Contours', blend: 'normal', hidden: true, defs: '<linearGradient id="g"/>', body: '<path d="M0 0L1 1"/>' },
    { group: 'Roads', name: 'Roads and streets', blend: 'normal', hidden: false, defs: '', body: '<path d="M0 0L9 9"/>' },
    { group: 'Names', name: 'Nothing', blend: 'normal', hidden: false, defs: '', body: ' ' },
  ]);
  assert.match(svg, /<g id="Ground" inkscape:groupmode="layer" inkscape:label="Ground">\n<g id="Hill_shading" inkscape:groupmode="layer" inkscape:label="Hill shading" style="mix-blend-mode:multiply">/);
  assert.match(svg, /inkscape:label="Contours" style="display:none"/);
  assert.match(svg, /<title>Lowtown &amp; Co<\/title>/);
  assert.ok(!svg.includes('Nothing'), 'an empty layer is left out');
  assert.ok(svg.indexOf('label="Ground"') < svg.indexOf('label="Roads"'), 'bottom first');
  assert.match(ILLUSTRATOR_SCRIPT, /layers\.add\(\)/);
  const jsx = afterEffectsScript('Lowtown', 4000, 2000, [{ group: 'Ground', name: 'Hill shading', blend: 'multiply', hidden: false, file: 'layers/01 Ground - Hill shading.png' }]);
  assert.match(jsx, /addComp\("Lowtown", 4000, 2000/);
  assert.match(jsx, /"layers\/01 Ground - Hill shading.png", name: "Ground: Hill shading", multiply: true/);
});

test('a web page (D634): pins stand at their pixels; the page has pins only when asked, and its script parses', () => {
  const { w, id } = town();
  addThings(w, id, [
    { kind: 'picture', name: 'The old mill', props: { file: 'mill.jpg', pin: true }, geom: [-3000, 1500] },
    { kind: 'picture', name: '', props: { file: 'b.png', pin: true, note: 'Back <b>corner</b>' }, geom: [3000, -1500] },
    { kind: 'picture', name: 'a picture, not a pin', props: { file: 'c.png', w: 100, h: 100 }, geom: [0, 0] },
  ]);
  const pins = webPins(w, id, 4000);
  assert.equal(pins.length, 2);
  assert.deepEqual([pins[0].x, pins[0].y, pins[0].name], [0, 0, 'The old mill']);
  assert.deepEqual([pins[1].x, pins[1].y, pins[1].name], [4000, 2000, 'Back <b>corner</b>']);
  assert.ok(SEND_TARGETS.some((t) => t.id === 'web'));
  const o = { title: 'T', width: 4000, height: 2000, tile: 256, levels: 13, type: 'webp', folder: 'map_files', credits: [], software: 'Map Maker' };
  const plain = zoomViewerPage(o), withPins = zoomViewerPage({ ...o, pins: pins.map((p) => ({ x: p.x, y: p.y, name: p.name, photo: 'photos/01 x.jpg' })) });
  assert.ok(!plain.includes('PINS') && !plain.includes('id="card"'), 'a page without pins is the poster page as before');
  assert.ok(withPins.includes('id="card"') && withPins.includes('The old mill') && !withPins.includes('<b>corner'), 'the note is data, never markup');
  for (const page of [plain, withPins]) new Function(/<script>([\s\S]*?)<\/script>/.exec(page)![1]);
});
