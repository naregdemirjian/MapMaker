// Room for the names on the map at world zoom (scale-10, -14, -16): a small country's name stays on its own country
// or is left out; names keep a gap; names keep clear of the map's corner buttons.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rng } from './helpers.ts';

test('a name larger than its country stays on it, or is left out (scale-10)', async () => {
  const { staysOnOwn } = await import('../src/render-engine/map-renderer.ts');
  // A small country A (x 0 to 10) between a large neighbour B (x 10 to 100) and the sea (x < 0).
  const ownerAt = (x: number) => (x < 0 ? null : x < 10 ? 'A' : 'B');
  // Written across the neighbour (Andorra over France): left out.
  assert.equal(staysOnOwn([0, 0, 60, 10], 'A', ownerAt), false);
  // Mostly over the sea and its own land (an island's name, or a coast's): stays.
  assert.equal(staysOnOwn([-50, 0, 10, 10], 'A', ownerAt), true);
  // Floating off its coast, on none of its own land: left out.
  assert.equal(staysOnOwn([-60, 0, -5, 10], 'A', ownerAt), false);
  // A large country's name on itself: stays.
  assert.equal(staysOnOwn([20, 0, 90, 10], 'B', ownerAt), true);
  // (D668) Told as soon as it can be, it is the same as counted over all fifteen points.
  const r = rng(7);
  for (let k = 0; k < 400; k++) {
    const land = Array.from({ length: 15 }, () => r.pick(['A', 'A', 'B', null])), whose = (x: number, y: number) => land[Math.floor(x) * 3 + Math.floor(y)];
    const own = land.filter((v) => v === 'A').length, other = land.filter((v) => v === 'B').length;
    assert.equal(staysOnOwn([0, 0, 5, 3], 'A', whose), own > 0 && other <= 15 / 4);
  }
});

test('two countries\' names keep a gap (scale-14)', async () => {
  const { spacedName } = await import('../src/render-engine/map-renderer.ts');
  const b = spacedName([100, 50, 160, 60], 10);
  assert.ok(b[0] < 100 && b[2] > 160 && b[1] < 50 && b[3] > 60);
  // A name just under another (touching) now counts as overlapping it.
  const under: [number, number, number, number] = [100, 60.5, 150, 70.5];
  assert.ok(b[3] > under[1]);
});

test('names keep clear of + − ⌂ in the corner (scale-16)', async () => {
  const { cornerBox } = await import('../src/ui/corner-keep-out.ts');
  assert.deepEqual(cornerBox([900, 700, 930, 780]), [896, 696, 934, 784]);
  assert.deepEqual(cornerBox([0, 0, 10, 10], 0), [0, 0, 10, 10]);
});

test('names in a solar system keep off the discs of the Sun and planets drawn large (words-62)', async () => {
  const { bodyDiscs } = await import('../src/space/space-renderer.ts');
  const discs = bodyDiscs([{ id: 0, x: 100, y: 100, r: 10 }, { id: 3, x: 300, y: 100, r: 1 }], 2.5);
  // The Sun's disc kept (a quarter larger, as photographed, and a pixel and a half round it); a dot of a planet not.
  assert.equal(discs.length, 1);
  assert.deepEqual(discs[0], { id: 0, box: [86, 86, 114, 114] });
});
