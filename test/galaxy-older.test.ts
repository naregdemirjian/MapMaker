// Older galaxies' new look (the Galaxy Studio's step 9c, D916; decision 1 (b), D908: looks follow the app): today's
// galaxies (the Milky Way, those of one's own made before the studio) and the studio's made at steps 4b and 5a drawn as
// look 5 on their own shapes. Their shapes, star systems and names are not touched (test/galaxy-legacy.test.ts keeps
// their fingerprints); smooth and lens-shaped galaxies stay look 4.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newDesign, lookOf, shapeKeyOf, summaryOf, type GalaxyDesign } from '../src/space/galaxy-design.ts';
import { drawnModel, galaxyCatalogue, galaxyLookOf, galaxyModel, noiseSeedOf, type GalaxySettings, type StudioModel } from '../src/space/galaxy.ts';
import { strandsOf } from '../src/space/galaxy-arms.ts';
import { cloudsAndDust5 } from '../src/space/galaxy-dust.ts';
import { CLOUD_FLOATS } from '../src/space/galaxy-clouds.ts';
import { pushAt } from '../src/space/galaxy-ride.ts';
import { applyStart, startById } from '../src/space/galaxy-starts.ts';
import { FACE_LOOK } from '../src/space/galaxy-design.ts';
import { galaxyPainter, paintedArms } from '../src/space/galaxy-picture.ts';

const SIX = { kind: 'invented' as const, seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };
const MILKY: GalaxySettings = { ...SIX, kind: 'milkyway' };
const OWN: GalaxySettings[] = [SIX, { ...SIX, seed: 3, arms: 2, bar: false }, { ...SIX, seed: 11, arms: 1, pitch: 18, bar: false }, { ...SIX, seed: 13, arms: 8, pitch: 30 }];
const made = (look: number): GalaxySettings => { const d = newDesign(SIX, 1); return { ...SIX, v: 2, design: { ...d, gen: { ...d.gen, look } } }; };

test('every older galaxy drawn as look 5; smooth and lens-shaped ones stay look 4; the look made with still keyed (D916)', () => {
  for (const g of [MILKY, ...OWN, made(2), made(3), made(4), { ...SIX, v: 2 as const, design: newDesign(SIX, 1, 0) }]) assert.equal(galaxyLookOf(g), 5);
  assert.deepEqual([made(2), made(3)].map((g) => lookOf(g.design)), [2, 3]);
  // (Their shapes' keys as they were, so kept renders and pictures stay theirs.)
  assert.equal(shapeKeyOf(MILKY), 'milkyway');
  assert.equal(shapeKeyOf(SIX), 'own|1|4|14|50000|1');
  assert.notEqual(shapeKeyOf(made(2)), shapeKeyOf(made(3)));
  const fresh = newDesign(SIX, 1);
  for (const id of ['smooth', 'lens', 'giant']) {
    // (D920: as kept from step 8a on, without the glow round them the kind works out now: look 4; with it, look 5. D3025: nor the raised dust, thick disc and faintness the lens-shaped start gives now.)
    const d: GalaxyDesign = applyStart(fresh, startById(id)!), { halo: _h, haloSize: _s, lifted: _l, faint: _f, thick: _t, ...dials } = d.dials;
    assert.equal(galaxyLookOf({ kind: 'invented', ...summaryOf(d), v: 2, design: { ...d, dials } }), 4, id);
    assert.equal(galaxyLookOf({ kind: 'invented', ...summaryOf(d), v: 2, design: d }), 5, id);
  }
  // (Face-on pictures drawn with an older look are made again at the next Apply.)
  assert.equal(FACE_LOOK, 3);
});

test('an older galaxy\'s drawn model: its painted arms among its arms, the 3D\'s push seed; its model, star systems and names untouched (D916)', () => {
  const before = JSON.stringify(galaxyModel(MILKY)), cat = galaxyCatalogue(MILKY);
  const m = drawnModel(MILKY) as StudioModel, own = galaxyModel(MILKY);
  assert.equal(m.arms.length, own.arms.length + own.paintArms!.length, 'the far side\'s painted arms drawn as strands too');
  assert.deepEqual(m.arms.slice(0, own.arms.length), own.arms, 'its arms first, as they are');
  assert.equal((m as { paintArms?: unknown }).paintArms, undefined);
  assert.equal(m.ride.noise + 11, noiseSeedOf(MILKY), 'the push seeded as the 3D\'s');
  assert.equal(JSON.stringify(galaxyModel(MILKY)), before, 'its model unchanged');
  assert.deepEqual(galaxyCatalogue(MILKY).stars.map((s) => [s.id, s.name, s.x, s.y, s.z]), cat.stars.map((s) => [s.id, s.name, s.x, s.y, s.z]));
  for (const g of OWN) {
    const d = drawnModel(g) as StudioModel;
    assert.deepEqual(d.arms, galaxyModel(g).arms, 'a galaxy of one\'s own: its arms as they are');
    assert.deepEqual(strandsOf(d).map((s) => [s.rRef, s.betaRef, s.pitch, s.from, s.to]), d.arms.map((a) => [a.rRef, a.betaRef, a.pitch, a.from, a.to]), 'tidy and curved: the strands are its arms');
    assert.equal(d.ride.noise + 11, noiseSeedOf(g));
    const [px, py] = pushAt(d, 12000, -8000);
    assert.ok(Number.isFinite(px) && Number.isFinite(py));
  }
  // A studio galaxy's drawn model is its own.
  const s = made(3);
  assert.deepEqual(drawnModel(s), galaxyModel(s));
});

test('older galaxies carry look 5\'s clouds and dust along their own arms (D916)', () => {
  for (const g of [MILKY, ...OWN]) {
    const m = drawnModel(g) as StudioModel, data = cloudsAndDust5(m, noiseSeedOf(g));
    assert.ok(data.length > CLOUD_FLOATS * 500, `${g.kind} ${g.seed}: clouds and dust laid`);
    assert.ok(data.every(Number.isFinite));
    // (Every piece within the galaxy.)
    let far = 0;
    for (let o = 0; o < data.length; o += CLOUD_FLOATS) if (Math.hypot(data[o], data[o + 1]) > m.radiusLy * 1.3) far++;
    assert.ok(far < data.length / CLOUD_FLOATS / 100, `${far} far out`);
  }
  // The Milky Way's far side has clouds where its painted arms run (beyond the middle from the Sun, x > 0).
  const mw = drawnModel(MILKY) as StudioModel, d = cloudsAndDust5(mw, noiseSeedOf(MILKY));
  let farSide = 0;
  for (let o = 0; o < d.length; o += CLOUD_FLOATS) if (d[o + 5] < 2.5 && d[o] > 30000) farSide++;
  assert.ok(farSide > 50, `${farSide} clouds on the far side`);
});

test('the painter (computers without 3D and without a face-on picture) draws fleecy and angular arms as look 5 does; tidy ones as before (D916)', () => {
  const fresh = newDesign(SIX, 1);
  const paint = (d: GalaxyDesign) => { const g: GalaxySettings = { kind: 'invented', ...summaryOf(d), v: 2, design: d }; return galaxyPainter({ model: galaxyModel(g), seed: noiseSeedOf(g), size: 128 }).rows(0, 128); };
  const differ = (a: Uint8ClampedArray, b: Uint8ClampedArray) => { let t = 0; for (let i = 0; i < a.length; i += 4) t += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); return t / (a.length / 4) / 3; };
  // A tidy, curved pattern: its arms as they were.
  const m = galaxyModel({ ...SIX, v: 2, design: fresh });
  assert.deepEqual(paintedArms(m), m.arms);
  assert.deepEqual(paintedArms(galaxyModel(MILKY)), [...galaxyModel(MILKY).arms, ...galaxyModel(MILKY).paintArms!]);
  // Fleecy and square: their strands (fragments, corners), so another picture than the tidy twin's.
  const fleecy = applyStart(fresh, startById('fleecy')!), square = applyStart(fresh, startById('square')!);
  const fm = galaxyModel({ kind: 'invented', ...summaryOf(fleecy), v: 2, design: fleecy }) as StudioModel;
  assert.equal(paintedArms(fm).length, strandsOf(fm).length);
  assert.ok(paintedArms(fm).length > fm.arms.length * 3, 'fleecy: many pieces');
  const tidy = (d: GalaxyDesign): GalaxyDesign => ({ ...d, parts: d.parts.map((p) => (p.type === 'arms' ? { ...p, values: { ...p.values, fleece: 0, angular: 0, branch: 0 } } : p)) });
  assert.ok(differ(paint(fleecy), paint(tidy(fleecy))) > 1, 'fleecy painted apart from tidy');
  assert.ok(differ(paint(square), paint(tidy(square))) > 1, 'square painted apart from curved');
});

test('start-92: an arm\'s name slides along its arm clear of the places round the Sun, or is left out; names keep clear of its letters (D916)', async () => {
  const { armTitle } = await import('../src/space/galaxy-marks.ts');
  const { makeSpaceView } = await import('../src/space/space-view.ts');
  const { armLabels } = await import('../src/space/galaxy.ts');
  const written: Array<[string, number, number]> = [];
  let at: [number, number] = [0, 0];
  const ctx = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? (s: string) => ({ width: s.length * 8 }) : k === 'translate' ? (x: number, y: number) => { at = [x, y]; } : k === 'fillText' ? (s: string, x: number, y: number) => { written.push([s, at[0] + x, at[1] + y]); } : typeof k === 'string' && ['save', 'restore', 'rotate', 'fill', 'stroke'].includes(k) ? () => undefined : undefined), set: () => true }) as unknown as CanvasRenderingContext2D;
  const view = makeSpaceView({ lon: -60, lat: 28, zoom: 0, rotation: 0, projection: 'equirectangular' } as never, 1252, 840, 60000);
  const orion = armLabels(galaxyModel(MILKY)).find((a) => /Orion/.test(a.name))!;
  // Nothing in the way: where it belongs, its letters' boxes returned.
  const free = armTitle(ctx, view, orion.name, orion.at, orion.path, '#fff', 'sans-serif');
  assert.ok(free && free.length === orion.name.replace(/\s/g, '').length + (orion.name.match(/\s/g)?.length ?? 0), 'every letter\'s box');
  // The crowd of places round its middle in the way: it slides clear of them, or is left out; never written over them.
  const mid = free![Math.floor(free!.length / 2)], crowd: Array<[number, number, number, number]> = [[mid[0] - 30, mid[1] - 30, mid[2] + 30, mid[3] + 30]];
  written.length = 0;
  const moved = armTitle(ctx, view, orion.name, orion.at, orion.path, '#fff', 'sans-serif', crowd);
  const meets = (a: number[], b: number[]) => !(a[2] < b[0] || a[0] > b[2] || a[3] < b[1] || a[1] > b[3]);
  if (moved) assert.ok(moved.every((b) => !meets(b, crowd[0])), 'clear of the crowd');
  else assert.equal(written.length, 0, 'left out: nothing written');
  // Everywhere in the way: left out.
  written.length = 0;
  assert.equal(armTitle(ctx, view, orion.name, orion.at, orion.path, '#fff', 'sans-serif', [[-1e5, -1e5, 1e5, 1e5]]), null);
  assert.equal(written.length, 0);
});
