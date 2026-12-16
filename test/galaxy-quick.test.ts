// The Galaxy Studio's step 2a (D386): brightness and glow keep the light gathered; the quick picture's thick disc; the
// star systems in What it is. (The quick picture itself is measured against the 3D in the test browser:
// e2e/galaxy-studio.e2e.ts, GALAXY_STUDIO_ONLY=agree.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lightKey, thickShare } from '../src/space/galaxy-volume.ts';
import { DEFAULT_APPEARANCE, volumeParams } from '../src/space/galaxy-content.ts';
import { galaxyModel, type GalaxySettings } from '../src/space/galaxy.ts';
import { systemsLine } from '../src/ui/galaxy-studio-model.ts';

const G: GalaxySettings = { kind: 'invented', seed: 5, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };

test('brightness and glow act on the picture alone: the light gathered is kept; any other part of the look starts it again (D386)', () => {
  const k = lightKey(DEFAULT_APPEARANCE);
  assert.equal(lightKey({ ...DEFAULT_APPEARANCE, exposure: 3.2 }), k);
  assert.equal(lightKey({ ...DEFAULT_APPEARANCE, glow: 0 }), k);
  assert.equal(lightKey({ ...DEFAULT_APPEARANCE, exposure: 0.4, glow: 2.5 }), k);
  for (const part of ['dust', 'gas', 'young', 'core', 'stars', 'background'] as const) assert.notEqual(lightKey({ ...DEFAULT_APPEARANCE, [part]: 1.5 }), k, part);
});

test('the quick picture\'s thick disc: the share of it within the space the 3D\'s rays cross, faded at the top and bottom as there (D382, D386)', () => {
  for (const g of [G, { ...G, radiusLy: 4000, bar: false }, { ...G, kind: 'milkyway' as const }]) {
    const q = volumeParams(galaxyModel(g));
    const share = thickShare(q), h = q.thick[1];
    // (Inside the space it is cut off at: tanh(zMax / h); unfaded below 0.55 zMax: at least tanh(0.55 zMax / h).)
    assert.ok(share <= Math.tanh(q.zMax / h) + 1e-6 && share >= Math.tanh((0.55 * q.zMax) / h) - 1e-6, `${share}`);
    assert.equal(thickShare(q), share, 'kept once worked out');
  }
});

test('What it is says the star systems of the design, and the map\'s until applied (D386: 342 beside a map of 600)', () => {
  assert.equal(systemsLine(600), '600 star systems on the map');
  assert.equal(systemsLine(342, 342), '342 star systems on the map');
  assert.equal(systemsLine(342, 600), '342 star systems (the map has 600 until you apply)');
  assert.equal(systemsLine(1200, 600), '1,200 star systems (the map has 600 until you apply)');
});
