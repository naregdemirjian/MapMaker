// The galaxy in three dimensions and its render (D380): the render kept with the map (checked, undone, dropped when
// the galaxy's shape changes), its look, the render seen flat as the map (moved, zoomed, turned), the exposure a
// picture's light calls for, and the map's own look as an atlas of the galaxy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { spaceSettingsOf } from '../src/world-model/world-settings.ts';
import { DEFAULT_GALAXY, galaxyModel, armLabels, armPoint, type GalaxySettings } from '../src/space/galaxy.ts';
import { appearanceOf, galaxyRenderOf, galaxyShapeKey, currentRender, renderCamera, sameAppearance, DEFAULT_APPEARANCE, APPEARANCE_PARTS, type GalaxyRender } from '../src/space/galaxy-look.ts';
import { pictureCamera, isPictureCamera, pictureFit, toScreen, toPicture, pictureView, panPicture, zoomPicture, turnPicture } from '../src/space/galaxy-picture-view.ts';
import { makeSpaceView } from '../src/space/space-view.ts';
import { meterLight, METER } from '../src/space/galaxy-content.ts';
import { skyLookOf, DEFAULT_SKY } from '../src/space/sky-look.ts';
import { spaceScene } from '../src/space/scene.ts';
import { planeFacing } from '../src/space/galaxy-marks.ts';

const MW: GalaxySettings = { ...DEFAULT_GALAXY, kind: 'milkyway' };
const OWN: GalaxySettings = { ...DEFAULT_GALAXY, kind: 'invented', seed: 4, arms: 3 };
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;

function aRender(g: GalaxySettings, o: Partial<GalaxyRender> = {}): GalaxyRender {
  return { file: 'assets/abc.png', width: 1600, height: 900, camera: { lon: -40, lat: 30, zoom: 0.3, rotation: 0 }, shape: galaxyShapeKey(g), appearance: { ...DEFAULT_APPEARANCE }, exposure: 6.5, samples: 128, at: '2026-12-10T00:00:00Z', ...o };
}

test('a galaxy\'s look: each part within bounds, missing parts as at first', () => {
  assert.deepEqual(appearanceOf(undefined), DEFAULT_APPEARANCE);
  const odd = appearanceOf({ exposure: 99, dust: -1, gas: 'lots', young: 2.5, glow: Number.NaN });
  assert.equal(odd.exposure, APPEARANCE_PARTS.find((p) => p.key === 'exposure')!.max);
  assert.equal(odd.dust, 0);
  assert.equal(odd.gas, 1, 'not a number: as at first');
  assert.equal(odd.young, 2.5);
  assert.equal(odd.glow, 1);
  assert.ok(sameAppearance(appearanceOf({}), DEFAULT_APPEARANCE));
  assert.ok(!sameAppearance(odd, DEFAULT_APPEARANCE));
});

test('a render as kept: checked (refused without its picture, size or camera), its camera in three dimensions; shown only while the galaxy keeps its shape', () => {
  const r = aRender(MW);
  assert.deepEqual(galaxyRenderOf(JSON.parse(JSON.stringify(r))), r);
  assert.equal(galaxyRenderOf(null), null);
  assert.equal(galaxyRenderOf({ ...r, file: '' }), null);
  assert.equal(galaxyRenderOf({ ...r, width: 0 }), null);
  assert.equal(galaxyRenderOf({ ...r, camera: { lon: 1 } }), null);
  assert.equal(galaxyRenderOf({ ...r, shape: 3 }), null);
  const loose = galaxyRenderOf({ ...r, width: 1600.4, appearance: { dust: 9 }, exposure: 'x', camera: { ...r.camera, target: [1, 2] } })!;
  assert.equal(loose.width, 1600);
  assert.equal(loose.appearance.dust, 4);
  assert.equal(loose.exposure, 1);
  assert.equal(loose.camera.target, undefined, 'a target needs three numbers');
  assert.equal(renderCamera(r).projection, 'equirectangular');
  // What the look depends on: the Milky Way is one shape whatever its star systems; one's own galaxy its seed and form.
  assert.equal(galaxyShapeKey(MW), galaxyShapeKey({ ...MW, seed: 9, systems: 100 } as GalaxySettings));
  assert.notEqual(galaxyShapeKey(OWN), galaxyShapeKey({ ...OWN, seed: 5 }));
  assert.equal(galaxyShapeKey(OWN), galaxyShapeKey({ ...OWN, systems: 50 } as GalaxySettings));
  assert.equal(currentRender({ ...MW, render: r }), r);
  assert.equal(currentRender({ ...OWN, render: aRender({ ...OWN, seed: 5 }) }), null, 'of another shape: not shown');
  assert.equal(currentRender(undefined), null);
});

test('a galaxy map\'s render and look: kept with the map, undone, kept for other star systems, dropped for another galaxy, refused on other maps', async () => {
  const { invertDiffs } = await import('../src/world-model/schema.ts');
  const world = new World();
  cmd.seedProject(world, 'Galaxies');
  const mw = cmd.createSpaceMap(world, 'The Milky Way', 'galaxy', undefined, { ...MW }).result;
  const galaxy = () => spaceSettingsOf(world.get('map_space', mw))!.galaxy!;
  const made = cmd.setGalaxyRender(world, mw, aRender(MW));
  assert.equal(made.label, 'Render the galaxy');
  assert.deepEqual(galaxy().render, aRender(MW));
  world.applyDiffs(invertDiffs(made.diffs));
  assert.equal(galaxy().render, undefined, 'undone');
  cmd.setGalaxyRender(world, mw, aRender(MW));
  // Its look: kept, within bounds, undone.
  const looked = cmd.setGalaxyAppearance(world, mw, { dust: 2.5, gas: 9 });
  assert.equal(galaxy().appearance!.dust, 2.5);
  assert.equal(galaxy().appearance!.gas, 4);
  world.applyDiffs(invertDiffs(looked.diffs));
  assert.equal(galaxy().appearance, undefined);
  cmd.setGalaxyAppearance(world, mw, { young: 1.5 });
  // Other star systems from another seed: the same galaxy, its render and look kept.
  cmd.setGalaxy(world, mw, { ...galaxy(), seed: 2 });
  assert.ok(galaxy().render, 'the Milky Way\'s render kept for other star systems');
  assert.equal(galaxy().appearance!.young, 1.5);
  // Removed (undone brings it back).
  const gone = cmd.setGalaxyRender(world, mw, null);
  assert.equal(galaxy().render, undefined);
  world.applyDiffs(invertDiffs(gone.diffs));
  assert.ok(galaxy().render);
  // One's own galaxy from another seed: another shape, its render dropped (undo brings it back).
  const own = cmd.createSpaceMap(world, 'Own', 'galaxy', undefined, { ...OWN }).result;
  cmd.setGalaxyRender(world, own, aRender(OWN));
  const other = cmd.setGalaxy(world, own, { ...OWN, seed: 5 });
  assert.equal(spaceSettingsOf(world.get('map_space', own))!.galaxy!.render, undefined);
  world.applyDiffs(invertDiffs(other.diffs));
  assert.ok(spaceSettingsOf(world.get('map_space', own))!.galaxy!.render);
  assert.throws(() => cmd.setGalaxyRender(world, cmd.createSpaceMap(world, 'Stars').result, aRender(MW)), /galaxy map/);
  assert.throws(() => cmd.setGalaxyAppearance(world, cmd.createSpaceMap(world, 'Stars 2').result, { dust: 1 }), /galaxy map/);
  // A render that is not one is not kept as one.
  const w2 = new World();
  cmd.seedProject(w2, 'Odd');
  const id = cmd.createSpaceMap(w2, 'The Milky Way', 'galaxy', undefined, { ...MW, render: { file: 'x.png' } } as never).result;
  assert.equal(spaceSettingsOf(w2.get('map_space', id))!.galaxy!.render, undefined);
});

test('the render seen flat: the whole picture in view at first, moved with the pointer, zoomed about it, turned; the galaxy where the render saw it', () => {
  const r = aRender(MW, { width: 2000, height: 1000 });
  const cam = pictureCamera();
  assert.ok(isPictureCamera(cam) && !isPictureCamera({ ...cam, projection: 'equirectangular' }));
  const f = pictureFit(r, cam, 1000, 800);
  assert.ok(near(f.s, 0.5), 'contained: half size');
  assert.deepEqual(toScreen(f, 1000, 500), [500, 400], 'the picture\'s middle in the frame\'s');
  const back = toPicture(f, ...toScreen(f, 123, 456));
  assert.ok(near(back[0], 123) && near(back[1], 456));
  // Zoomed about a point: that point of the picture stays under the pointer.
  const at = toPicture(f, 700, 300);
  const z = zoomPicture(cam, r, 1000, 800, 1.5, 700, 300);
  const fz = pictureFit(r, z, 1000, 800);
  const still = toScreen(fz, at[0], at[1]);
  assert.ok(near(still[0], 700, 1e-6) && near(still[1], 300, 1e-6), `stays at ${still}`);
  assert.equal(zoomPicture(cam, r, 1000, 800, 20).zoom, 8, 'no closer than 2^8');
  // Dragged: the picture follows the pointer.
  const p = panPicture(z, r, 1000, 800, 40, -25);
  const moved = toScreen(pictureFit(r, p, 1000, 800), at[0], at[1]);
  assert.ok(near(moved[0], 740, 1e-6) && near(moved[1], 275, 1e-6));
  // Turned a quarter about the middle.
  assert.ok(near(turnPicture(cam, 1000, 800, 900, 400, 500, 800).rotation, 90));
  // The galaxy's points where the render's own camera put them, laid as the picture lies.
  const base = makeSpaceView(renderCamera(r), r.width, r.height, 60000);
  const v = pictureView(r, cam, 1000, 800, 60000);
  for (const pt of [[0, 0, 0], [-26000, 0, 0], [20000, 15000, 500]] as Array<[number, number, number]>) {
    const q = base.project(pt)!, s = v.project(pt)!;
    const want = toScreen(f, q[0], q[1]);
    assert.ok(near(s[0], want[0], 1e-6) && near(s[1], want[1], 1e-6));
  }
  assert.equal(v.picture.render, r);
});

test('exposure from the picture\'s light: half its light at the key; a few very bright pixels held below white; a dark picture as it is', () => {
  const n = 64 * 64, px = new Float32Array(n * 4);
  // A galaxy over a third of the frame: light 0.2 everywhere in it.
  for (let i = 0; i < n; i++) if (i % 3 === 0) px.set([0.2, 0.2, 0.2, 1], i * 4);
  assert.ok(near(meterLight(px), METER.key / 0.2, 1e-4), 'half its light at the key');
  // A bright core over a few pixels: the exposure keeps it below white.
  for (let i = 0; i < 40; i++) px.set([50, 50, 50, 1], i * 12);
  const e = meterLight(px);
  assert.ok(e <= METER.white / 50 + 1e-6, `${e}`);
  // Nothing to see: as it is.
  assert.equal(meterLight(new Float32Array(n * 4)), 1);
});

test('the galaxy map\'s own look (D380): an atlas by default, every choice within bounds; the arms\' names along them; the plane\'s marks fade edge on', () => {
  assert.equal(DEFAULT_SKY.galaxyMarks, 'atlas');
  assert.equal(DEFAULT_SKY.galaxyGrid, 'atlas');
  assert.equal(DEFAULT_SKY.galaxySystems, 'all');
  const odd = skyLookOf({ galaxyMarks: 'pictures', galaxyGrid: 'rings', galaxySystems: 'held' });
  assert.equal(odd.galaxyMarks, 'atlas');
  assert.equal(odd.galaxyGrid, 'rings');
  assert.equal(odd.galaxySystems, 'held');
  for (const g of [MW, OWN]) {
    const m = galaxyModel(g);
    for (const [i, a] of armLabels(m).entries()) {
      assert.ok(a.path.length >= 20, `${a.name}: a line to write along`);
      const arm = m.arms[i];
      // Every point of the line on the arm, and the name's place among them.
      for (const p of a.path) assert.ok(Math.hypot(p[0], p[1]) <= m.radiusLy + 1);
      assert.ok(a.path.some((p) => Math.hypot(p[0] - a.at[0], p[1] - a.at[1]) < 1e-6 + arm.rRef * 0.2));
      const [x, y] = armPoint(arm, arm.betaRef);
      assert.ok(Number.isFinite(x) && Number.isFinite(y));
    }
  }
  const scene = spaceScene(spaceSettingsOf({ id: 'm', name: 'MW', kind: 'space', settings: JSON.stringify({ space: { catalogue: 'galaxy', galaxy: MW } }) } as never), 0 as never);
  assert.deepEqual(scene.atlas?.home, galaxyModel(MW).home);
  assert.equal(scene.atlas?.homeName, 'Sun');
  const camera = { lon: 0, lat: 0, zoom: 0, rotation: 0, projection: 'equirectangular' as const };
  assert.equal(planeFacing(makeSpaceView({ ...camera, lat: 89 }, 800, 600, 60000)), 1, 'from above: all');
  assert.equal(planeFacing(makeSpaceView({ ...camera, lat: 2 }, 800, 600, 60000)), 0, 'edge on: none');
});

test('close maps (D381): a finer map of the disc in view close in, none for the whole galaxy or edge on; each pixel\'s ray as the view projects it', async () => {
  const { rayAt, closeWanted, discFootprint, shotOf } = await import('../src/space/galaxy-volume.ts');
  const { volumeParams } = await import('../src/space/galaxy-content.ts');
  const q = volumeParams(galaxyModel(MW)), whole = (2 * q.E) / 4096;
  const sun: [number, number, number] = [-26000, 0, 0];
  // A point drawn at a pixel lies on that pixel's ray (turned view, perspective).
  const view = makeSpaceView({ lon: -100, lat: 50, zoom: 5.5, rotation: 20, projection: 'equirectangular', target: sun }, 900, 560, 60000);
  const s = shotOf(view, 1);
  for (const P of [[-25000, 800, 40], [-27500, -1500, -300], sun] as Array<[number, number, number]>) {
    const [x, y] = view.project(P)!;
    const { ro, rd } = rayAt(s, x, y);
    const v = [P[0] - ro[0], P[1] - ro[1], P[2] - ro[2]], along = v[0] * rd[0] + v[1] * rd[1] + v[2] * rd[2];
    const off = Math.hypot(v[0] - rd[0] * along, v[1] - rd[1] * along, v[2] - rd[2] * along);
    assert.ok(off < along * 1e-5, `on its pixel's ray (${off} ly off at ${along})`);
  }
  // Close in: a close map round the Sun, much finer than the whole galaxy's; the part in view inside it.
  const want = closeWanted(s, 0, 0, s.width, s.height, q, whole)!;
  assert.ok(want && want.texel * 1.6 <= whole, `finer (${want?.texel} against ${whole})`);
  const f = discFootprint(s, 0, 0, s.width, s.height, q.h[0] * 3, q.rMax)!;
  assert.ok(want.rect[0] <= f.x && want.rect[1] <= f.y && want.rect[0] + want.rect[2] >= f.x + f.side && want.rect[1] + want.rect[2] >= f.y + f.side, 'the part in view inside it');
  assert.ok(want.rect[0] < sun[0] && want.rect[0] + want.rect[2] > sun[0] && want.rect[1] < 0 && want.rect[1] + want.rect[2] > 0, 'round the Sun');
  assert.ok(f.foot > 0 && near(want.texel, Math.max(f.foot * 0.75, f.side / 2048), 1e-9), `as fine as a pixel there (${f.foot} ly)`);
  // A tile of the picture wants less of the disc than the whole picture.
  const tile = discFootprint(s, 0, 0, 256, 256, q.h[0] * 3, q.rMax)!;
  assert.ok(tile.side < f.side, 'a tile, a smaller part');
  // The whole galaxy in view, or close in but edge on: the whole galaxy's map will do.
  const far = shotOf(makeSpaceView({ lon: -30, lat: 30, zoom: 0, rotation: 0, projection: 'equirectangular' }, 900, 560, 60000), 1);
  assert.equal(closeWanted(far, 0, 0, far.width, far.height, q, whole), null);
  const edge = shotOf(makeSpaceView({ lon: -100, lat: 1, zoom: 5.5, rotation: 0, projection: 'equirectangular', target: sun }, 900, 560, 60000), 1);
  assert.equal(closeWanted(edge, 0, 0, edge.width, edge.height, q, whole), null);
  // Looking away from the disc: none of it in view.
  const away = shotOf(makeSpaceView({ lon: -100, lat: -89, zoom: 8, rotation: 0, projection: 'equirectangular', target: [-26000, 0, 200000] }, 900, 560, 60000), 1);
  assert.equal(discFootprint(away, 0, 0, away.width, away.height, q.h[0] * 3, q.rMax), null);
});

test('seen from the side (D382): discs as thick as the Milky Way\'s, a faint halo, nothing cut off where the rays end; single stars as high as the discs', async () => {
  const { volumeParams, starData } = await import('../src/space/galaxy-content.ts');
  for (const g of [MW, OWN]) {
    const m = galaxyModel(g), q = volumeParams(m), [hOld, hYoung, hGas, hDust] = q.h;
    // A sech² layer of h falls by e every h / 2 far from the plane: the Milky Way's old thin disc every 900 light-years
    // (300 parsecs measured), the thick disc's three times that; the dust thinner than the old stars, thicker than the
    // young ones, so that a dark lane runs along the middle of the light.
    if (g === MW) assert.ok(near(hOld / 2, 900, 1), `thin disc ${hOld / 2} ly`);
    assert.ok(q.thick[1] / hOld > 2.8 && q.thick[1] / hOld < 3.6, 'thick disc three times as thick');
    assert.ok(hGas < hYoung && hYoung < hDust && hDust < hOld * 0.5, 'gas, young stars, dust, old stars');
    // The space the rays cross holds the thin disc and the bulge (what is left above is faded out, not cut off).
    assert.ok(1 / Math.cosh(q.zMax / hOld) ** 2 < 1e-4 && q.zMax >= m.bulge * 4, `room above (${q.zMax} ly)`);
    // The halo's light, all told, a few hundredths of the old disc's (38 % before, a grey box round the galaxy edge on).
    const halo = 1.25 * q.thick[2] * (q.thick[3] / q.disc[0]) ** 2;
    assert.ok(halo > 0.01 && halo < 0.05, `halo ${halo}`);
    // Single stars of the disc and arms as high as the layers they shine in: between the young stars' and the old.
    const s = starData(m, 3, 20000), zs: number[] = [];
    for (let i = 0; i < 20000; i++) if (Math.hypot(s[i * 6], s[i * 6 + 1]) > m.bulge * 3) zs.push(Math.abs(s[i * 6 + 2]));
    zs.sort((a, b) => a - b);
    const mid = zs[zs.length >> 1], sechMid = Math.atanh(0.5);
    assert.ok(mid > hYoung * sechMid && mid < hOld * sechMid, `stars' middle height ${mid} ly`);
  }
});
