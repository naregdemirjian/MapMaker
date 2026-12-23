// The Milky Way of new maps (D3012): its mark in the project, its arms where they are measured near the Sun, its names, its
// places and star systems; and the Milky Way of every map before untouched (its fingerprints: galaxy-legacy.test.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as cmd from '../src/domain/commands.ts';
import { DEFAULT_GALAXY, galaxyCached, galaxyCatalogue, galaxyModel, SYSTEM_ID_BASE, type GalaxySettings } from '../src/space/galaxy.ts';
import { currentRender, DEFAULT_APPEARANCE, galaxyShapeKey } from '../src/space/galaxy-look.ts';
import { milkyWayArms } from '../src/space/galaxy6-milky-way.ts';
import { spaceSettingsOf } from '../src/world-model/world-settings.ts';
import { World } from '../src/world-model/world.ts';

const OLD: GalaxySettings = { ...DEFAULT_GALAXY }, NEW: GalaxySettings = { ...DEFAULT_GALAXY, layout: 2 }, KPC = 3261.56, SUN = 8.178;

test('a map keeps which Milky Way it is: through the project, another draw of its star systems; a map before stays as it was', () => {
  const w = new World(); cmd.seedProject(w, 'Earth');
  const at = (id: string) => spaceSettingsOf(w.get('map_space', id))!.galaxy!;
  const a = cmd.createSpaceMap(w, 'New', 'galaxy', undefined, NEW).result!, b = cmd.createSpaceMap(w, 'Before', 'galaxy', undefined, OLD).result!;
  assert.equal(at(a).layout, 2); assert.equal('layout' in at(b), false);
  cmd.setGalaxy(w, a, { ...at(a), seed: 2 }); cmd.setGalaxy(w, b, { ...at(b), seed: 2 });
  assert.equal(at(a).layout, 2); assert.equal(at(a).seed, 2); assert.equal('layout' in at(b), false);
  // (a galaxy of one's own has no such mark)
  const c = cmd.createSpaceMap(w, 'Own', 'galaxy', undefined, { ...NEW, kind: 'invented' }).result!;
  assert.equal('layout' in at(c), false);
});

test('a picture of the one is never shown for the other', () => {
  assert.equal(galaxyShapeKey(OLD), 'milkyway'); assert.notEqual(galaxyShapeKey(NEW), galaxyShapeKey(OLD));
  const render = { file: 'x', width: 1, height: 1, camera: { lon: 0, lat: 0, zoom: 0, rotation: 0 }, shape: 'milkyway', appearance: DEFAULT_APPEARANCE, exposure: 1, samples: 1, at: '' };
  assert.ok(currentRender({ ...OLD, render })); assert.equal(currentRender({ ...NEW, render }), null);
});

test('toward and away from the Sun the arms lie where they are measured (Reid et al. 2014), within half a kiloparsec, in their order', () => {
  // (Their distances from the middle on the line through the Sun, by the paper's radii, angles and pitches.)
  const measured = [5.83, 10.1, 6.83, 13.8, 8.53];
  milkyWayArms().forEach((c, k) => {
    let near = 1e9;
    for (let i = 1; i < c.n; i++) if (c.x[i] < 0 && c.y[i - 1] * c.y[i] <= 0 && Math.abs(-c.x[i] - measured[k]) < Math.abs(near - measured[k])) near = -c.x[i];
    assert.ok(Math.abs(near - measured[k]) < 0.55, `${galaxyModel(NEW).arms[k].name}: ${near.toFixed(2)} for ${measured[k]}`);
  });
});

test('the places stand where they did; star systems ride the arms, each by its number, none out in the dark', () => {
  const old = galaxyCatalogue(OLD), cat = galaxyCatalogue(NEW), places = (c: typeof cat) => c.stars.filter((s) => !s.minor);
  assert.deepEqual(places(cat), places(old)); assert.equal(places(cat).length, 33);
  const systems = cat.stars.filter((s) => s.minor); assert.equal(systems.length, 600); assert.equal(systems[0].id, SYSTEM_ID_BASE); assert.equal(new Set(systems.map((s) => s.name)).size, 600);
  const more = galaxyCatalogue({ ...NEW, systems: 2000 }); assert.deepEqual(more.stars.slice(0, cat.stars.length), cat.stars);
  const arms = milkyWayArms(), near = (x: number, y: number) => Math.min(...arms.map((c) => { let d = 1e9; for (let i = 0; i < c.n; i++) d = Math.min(d, Math.hypot(c.x[i] * KPC - x, c.y[i] * KPC - y)); return d; }));
  const far = more.stars.filter((s) => s.minor), R = far.map((s) => Math.hypot(s.x, s.y));
  assert.ok(Math.max(...R) < 60000 && Math.min(...R) > 7000); assert.ok(far.filter((s) => near(s.x, s.y) < 2300).length > 0.55 * far.length);
  assert.ok(R.filter((r) => r > 16.5 * KPC).length < 0.02 * far.length);
});

test('each arm has its name on it, apart from the others', () => {
  const names = galaxyCached(NEW).arms; assert.deepEqual(names.map((a) => a.name), galaxyModel(NEW).arms.map((a) => a.name));
  for (const a of names) { assert.ok(a.path.length > 8); assert.ok(a.path.some((p) => p[0] === a.at[0] && p[1] === a.at[1])); }
  for (let i = 0; i < 5; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(names[i].at[0] - names[j].at[0], names[i].at[1] - names[j].at[1]) > 1.5 * KPC);
  assert.ok(Math.hypot(names[4].at[0] + SUN * KPC, names[4].at[1]) < KPC);
});
