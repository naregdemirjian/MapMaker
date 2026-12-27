// The Galaxy Studio's step 2a (D491): brightness and glow keep the light gathered; the quick picture's thick disc; the
// star systems in What it is. (The quick picture itself is measured against the 3D in the test browser:
// e2e/galaxy-studio.e2e.ts, GALAXY_STUDIO_ONLY=agree.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GalaxyVolume, lightKey, thickShare } from '../src/space/galaxy-volume.ts';
import { DEFAULT_APPEARANCE, volumeParams } from '../src/space/galaxy-content.ts';
import { galaxyModel, type GalaxySettings } from '../src/space/galaxy.ts';
import { systemsLine } from '../src/ui/galaxy-studio-model.ts';

const G: GalaxySettings = { kind: 'invented', seed: 5, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };

test('brightness and glow act on the picture alone: the light gathered is kept; any other part of the look starts it again (D491)', () => {
  const k = lightKey(DEFAULT_APPEARANCE);
  assert.equal(lightKey({ ...DEFAULT_APPEARANCE, exposure: 3.2 }), k);
  assert.equal(lightKey({ ...DEFAULT_APPEARANCE, glow: 0 }), k);
  assert.equal(lightKey({ ...DEFAULT_APPEARANCE, exposure: 0.4, glow: 2.5 }), k);
  for (const part of ['dust', 'gas', 'young', 'core', 'stars', 'background'] as const) assert.notEqual(lightKey({ ...DEFAULT_APPEARANCE, [part]: 1.5 }), k, part);
});

test('the quick picture\'s thick disc: the share of it within the space the 3D\'s rays cross, faded at the top and bottom as there (D487, D491)', () => {
  for (const g of [G, { ...G, radiusLy: 4000, bar: false }, { ...G, kind: 'milkyway' as const }]) {
    const q = volumeParams(galaxyModel(g));
    const share = thickShare(q), h = q.thick[1];
    // (Inside the space it is cut off at: tanh(zMax / h); unfaded below 0.55 zMax: at least tanh(0.55 zMax / h).)
    assert.ok(share <= Math.tanh(q.zMax / h) + 1e-6 && share >= Math.tanh((0.55 * q.zMax) / h) - 1e-6, `${share}`);
    assert.equal(thickShare(q), share, 'kept once worked out');
  }
});

test('What it is says the star systems of the design, and the map\'s until applied (D491: 342 beside a map of 600)', () => {
  assert.equal(systemsLine(600), '600 star systems on the map');
  assert.equal(systemsLine(342, 342), '342 star systems on the map');
  assert.equal(systemsLine(342, 600), '342 star systems (the map has 600 until you apply)');
  assert.equal(systemsLine(1200, 600), '1,200 star systems (the map has 600 until you apply)');
});

test('a kept galaxy\'s pictures made beside its views (D3030): the one from above goes first, for the studio waits for it to close; the others wait for it, for a view that moves and for one that shows nothing yet, not for a render', async () => {
  const each = (GalaxyVolume.prototype as unknown as { each(this: object, over: () => boolean, step: () => boolean, first?: boolean): Promise<boolean> }).each;
  // (The drawing's own counts, a render under way, no card.)
  const drawing = (more: object = {}): object => ({ ok: true, facing: 0, tick: 0, work: { changed: -1e9 }, olderView: { at: -1e9, there: true }, finals: new Set([{}]), ...more });
  const goesOn = async (d: object, first = false): Promise<boolean> => {
    let over = false, steps = 0; const made = each.call(d, () => over, () => { steps++; return true; }, first);
    await new Promise((r) => setTimeout(r, 30)); over = true; assert.equal(await made, steps > 0); return steps > 0;
  };
  const moves = { work: { changed: performance.now() + 1000 } }, empty = { olderView: { at: performance.now(), there: false } }, facing = { facing: 1 };
  assert.equal(await goesOn(drawing()), true, 'a small picture beside a render');
  for (const [what, more] of [['a view that moves', moves], ['a view with nothing to show yet', empty], ['a picture from above', facing]] as const) assert.equal(await goesOn(drawing(more)), false, `waits for ${what}`);
  assert.equal(await goesOn(drawing({ ...moves, ...empty, ...facing }), true), true, 'the picture from above waits for nothing');
  assert.equal(await goesOn(drawing({ ok: false }), true), false, 'a card that was lost: none');
});
