// How near a galaxy of the new look opens, and how plainly its star systems show over it (D3015).
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_GALAXY, type GalaxySettings } from '../src/space/galaxy.ts';
import { galaxyLens, galaxyOpens, setLook6 } from '../src/space/galaxy6-view-on.ts';
import { homeCamera, makeSpaceView, spaceCamera } from '../src/space/space-view.ts';
import { placeMark } from '../src/space/galaxy-marks.ts';
import { systemsPlain } from '../src/space/space-renderer.ts';
import { currentFace, FIRST_SIGHT, MILKY_WAY_FACE } from '../src/space/galaxy-pictures.ts';
import { existsSync } from 'node:fs';

const MILKY_WAY: GalaxySettings = { ...DEFAULT_GALAXY, layout: 2 }, R = 60000;
beforeEach(() => setLook6(false));

test('a galaxy of the new look opens nearer, its outer ring in view whatever the shape of the window; every other map of space as before', () => {
  assert.equal(galaxyOpens(MILKY_WAY, 1258, 830), 0, 'the new look off');
  setLook6(true);
  assert.ok(Math.abs(galaxyOpens(MILKY_WAY, 1258, 830) - 0.45) < 0.01); assert.equal(galaxyOpens(MILKY_WAY, 700, 900), 0); assert.equal(galaxyOpens(MILKY_WAY, 0, 0), 0);
  for (const g of [DEFAULT_GALAXY, null, undefined]) assert.equal(galaxyOpens(g, 1258, 830), 0);
  for (const [w, h] of [[1258, 830], [1916, 1118], [900, 900], [1000, 850], [3840, 1080], [500, 900]]) {
    const v = makeSpaceView(spaceCamera(galaxyOpens(MILKY_WAY, w, h)), w, h, R, false, galaxyLens(MILKY_WAY));
    for (let a = 0; a < 2 * Math.PI; a += 0.1) { const p = v.project([R * Math.cos(a), R * Math.sin(a), 0])!; assert.ok(p[0] > 0 && p[0] < w && p[1] > 0 && p[1] < h, `${w} x ${h}: ${p}`); }
  }
  assert.deepEqual(spaceCamera(), { lon: -60, lat: 28, zoom: 0, rotation: 0, projection: 'equirectangular' });
  assert.equal(homeCamera({ ...spaceCamera(), zoom: 5, target: [1, 2, 3] }, false, 0.4).zoom, 0.4); assert.equal(homeCamera({ ...spaceCamera(), zoom: 5 }, false).zoom, 0);
});

test('star systems show quietly where they crowd, from the side above all, and plainly close in', () => {
  const of = (lat: number, zoom: number, n = 600): number => systemsPlain(makeSpaceView({ ...spaceCamera(zoom), lat }, 1258, 830, R, false, 15), R, n);
  assert.ok(of(1, 0.45) < 0.2); assert.ok(of(28, 0.45) > 0.5 && of(28, 0.45) < 0.9); assert.ok(of(90, 0.45) > of(28, 0.45)); assert.equal(of(28, 2, 100), 1); assert.equal(of(28, 0.45, 20), 1);
  for (const lat of [0, 45, 90]) for (const n of [0, 1, 5000]) assert.ok(of(lat, 0, n) >= 0.15 && of(lat, 0, n) <= 1);
});

test('a quiet star system is a point of light, it darkens nothing; a plain one is the dot it was (D3038)', () => {
  const laid = (strength: number, onLight = false): string[] => {
    const said: string[] = [], c: Record<string, unknown> = { globalAlpha: 1, globalCompositeOperation: 'source-over', fillStyle: '', save() {}, restore() {}, beginPath() {}, stroke() {}, r: 0, arc(_x: number, _y: number, r: number) { c.r = r; }, fill() { said.push([c.globalCompositeOperation, c.fillStyle, (c.globalAlpha as number).toFixed(3), (c.r as number).toFixed(2)].join(' ')); } };
    placeMark(c as unknown as CanvasRenderingContext2D, 'star system', '', 5, 5, 2, '#dfe8ff', 1, strength, onLight); return said;
  };
  assert.deepEqual(laid(1), ['source-over rgba(0,0,0,0.28) 1.000 2.80', 'source-over #dfe8ff 0.850 2.00']);
  for (const s of [0.15, 0.3, 0.5]) assert.deepEqual(laid(s), [`lighter #dfe8ff ${(0.6 * s).toFixed(3)} 1.70`]);
  const between = laid(0.75); assert.equal(between.length, 3); assert.ok(between[0].startsWith('lighter') && between[1].includes('rgba(0,0,0,0.28) 0.375') && between[2].startsWith('source-over #dfe8ff 0.319'));
  assert.deepEqual(laid(0.2, true), ['source-over rgba(0,0,0,0.28) 0.200 2.80', 'source-over #dfe8ff 0.170 2.00'], 'on a light sky added light is not seen: the dot with its shadow, as quiet');
});

test('the default Milky Way of the new look brings its own picture from above, for computers without 3D graphics and for the globe', () => {
  assert.equal(currentFace(MILKY_WAY), null, 'the new look off');
  setLook6(true); assert.equal(currentFace(MILKY_WAY), MILKY_WAY_FACE); for (const f of [MILKY_WAY_FACE, FIRST_SIGHT]) assert.ok(existsSync(f.file));
  assert.equal(currentFace(DEFAULT_GALAXY), null, 'a Milky Way of before'); assert.equal(currentFace({ ...DEFAULT_GALAXY, kind: 'invented', seed: 7 }), null);
});
