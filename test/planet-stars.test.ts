// A planet's second star, added and taken away in the Planet Studio (D4025): what it gives the planet, where it may
// stand, what the studio says of it; and a planet with one star as it was.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WORLD_KINDS, definitionOf, definitionProblems, newDefinition, type PlanetDefinition } from '../src/planet/model/definition.ts';
import { derive } from '../src/planet/model/physics.ts';
import { settingsChanged, whyItLooksSo, type SeaFacts } from '../src/planet/why.ts';
import { AU_KM } from '../src/globe3d/astro.ts';
import { pairSystem } from '../src/globe3d/bodies.ts';
import { addSecondStar, nearestFar, placeSecondStar, removeSecondStar } from '../src/ui/planet-stars.ts';

const change = (d: PlanetDefinition, f: (d: PlanetDefinition) => void) => { const c = structuredClone(d); f(c); return c; };
/** What the sea stage says of an Earth, as far as the chain of causes needs it. */
const SEA = { share: 0.71, dry: false, fate: 'liquid', kept: false, cause: null, air: 'held', escapeKmS: 11.2, neededKmS: 5.5, pressureBar: 1.013, absorbed: 238, limit: 277, iceK: 280, iceLastsK: 200 } as unknown as SeaFacts;
const light = (d: PlanetDefinition) => whyItLooksSo(d, derive(d), SEA, null)[0].cause;

test('a second star added and taken away leaves the description as it was, to the last byte', () => {
  for (const id of WORLD_KINDS) {
    const d = newDefinition(id, 7), was = JSON.stringify(d);
    assert.deepEqual([d.star.arrangement, d.star.stars.length, 'companionAu' in d.star], ['single', 1, false], id);
    const two = change(d, addSecondStar), far = change(two, (c) => placeSecondStar(c, 'companion'));
    assert.deepEqual([two.star.stars.length, definitionProblems(two), definitionProblems(far)], [2, [], []], id);
    // (Read back from a project as it was put there.)
    assert.equal(JSON.stringify(definitionOf(JSON.parse(JSON.stringify(two)))), JSON.stringify(two), id);
    assert.equal(JSON.stringify(definitionOf(JSON.parse(JSON.stringify(far)))), JSON.stringify(far), id);
    assert.equal(JSON.stringify(change(two, removeSecondStar)), was, id);
    assert.equal(JSON.stringify(change(far, removeSecondStar)), was, id);
    assert.equal(JSON.stringify(change(far, (c) => placeSecondStar(c, 'circumbinary'))), JSON.stringify(two), id);
  }
});

test('close by, the planet goes round both, lit by both; far off, round the first, hardly warmer', () => {
  const d = newDefinition('earthlike', 7), one = derive(d);
  const pair = derive(change(d, (c) => { addSecondStar(c); c.star.stars[1].massSun = 1; }));
  assert.ok(Math.abs(pair.insolationEarth / one.insolationEarth - 2) < 1e-9, 'twice the light');
  assert.ok(Math.abs(pair.yearDays / one.yearDays - Math.SQRT1_2) < 1e-4, 'round twice the mass in seven tenths of the time');
  const beside = change(d, (c) => { addSecondStar(c); c.star.stars[1].massSun = 1; placeSecondStar(c, 'companion'); }), far = derive(beside);
  assert.equal(beside.star.companionAu, 100);
  assert.equal(far.yearDays, one.yearDays);
  assert.ok(Math.abs(far.insolationEarth - one.insolationEarth - 1e-4) < 2e-6, `a ten thousandth more light (${far.insolationEarth - one.insolationEarth})`);
});

test('a far second star stands where the studio says it does, never nearer than the planet\'s orbit can bear', () => {
  const at = (d: PlanetDefinition) => {
    const s = d.star.stars.map((x, i) => ({ id: i + 1, name: '', lightSun: 1, teffK: 5772, massSun: x.massSun, seed: i }));
    const p = pairSystem({ arrangement: 'companion', stars: [s[0], s[1]], au: d.orbit.semiMajorAu, e: 0, yearDays: 365, R: 6371, companionAu: d.star.companionAu, seed: 7 }).places(0);
    return Math.hypot(...p.get(2)!) / AU_KM;
  };
  for (const [au, a, b] of [[1, 1, 0.5], [0.03, 0.2, 0.1], [9, 1, 3], [10, 0.1, 3], [30, 1, 1]] as const) {
    const d = change(newDefinition('earthlike', 7), (c) => { c.star.stars[0].massSun = a; c.orbit.semiMajorAu = au; addSecondStar(c); c.star.stars[1].massSun = b; placeSecondStar(c, 'companion'); });
    const least = nearestFar(d);
    assert.ok(least >= 1 && d.star.companionAu! >= least, `${d.star.companionAu} at least ${least}`);
    for (const set of [d.star.companionAu!, least * 1.001, 5000]) {
      const c = change(d, (x) => { x.star.companionAu = set; });
      assert.ok(Math.abs(at(c) / set - 1) < 1e-9, `${set} AU from a planet at ${au}: drawn at ${at(c)}`);
    }
    // (Nearer, the globe draws it where the orbit bears it: the studio says how far that is.)
    if (least > 1) assert.ok(Math.abs(at(change(d, (x) => { x.star.companionAu = least / 2; })) / least - 1) < 1e-9);
  }
  // One as heavy as the first bears a planet to about a quarter of its distance.
  assert.ok(Math.abs(nearestFar(change(newDefinition('earthlike', 7), (c) => { addSecondStar(c); c.star.stars[1].massSun = 1; })) - 1 / 0.274) < 1e-6);
});

test('what the studio says of two stars; of one, the words it had', () => {
  const d = newDefinition('earthlike', 7), pair = change(d, addSecondStar), far = change(pair, (c) => placeSecondStar(c, 'companion'));
  assert.equal(light(d), 'A G2 star 1.00 × as bright as the Sun, 1.00 AU away');
  assert.match(light(pair), /^A G2 and a [KM]\d star, together 1\.0\d × as bright as the Sun, 1\.00 AU away$/);
  assert.equal(light(change(pair, (c) => { c.star.stars[1].massSun = 1; })), 'Two G2 stars, together 2.00 × as bright as the Sun, 1.00 AU away');
  assert.match(light(far), /^A G2 star 1\.00 × as bright as the Sun, 1\.00 AU away; and a [KM]\d star 0\.0\d × as bright, 100 AU away$/);
  const words = (a: PlanetDefinition, b: PlanetDefinition) => settingsChanged(a, b).map((c) => `${c.name}: ${c.before} → ${c.after}`);
  assert.deepEqual(words(d, pair), ['Second star: none → close', 'The second star\'s mass: none → 0.50 Suns']);
  assert.deepEqual(words(pair, far), ['Second star: close → far', 'The second star\'s distance: none → 100 AU']);
  assert.deepEqual(words(pair, change(pair, (c) => { c.star.stars[1].massSun = 0.9; })), ['The second star\'s mass: 0.50 Suns → 0.90 Suns']);
  assert.deepEqual(words(pair, change(pair, (c) => { c.star.stars[1].luminositySun = 2; c.star.stars[1].teffK = 9000; })), ['The second star\'s light, set by hand: none → 2.000 × the Sun\'s', 'The second star\'s surface temperature, set by hand: none → 9,000 K']);
  assert.deepEqual(words(d, d), []);
});
