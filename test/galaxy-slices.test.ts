// The Galaxy Studio's step 2b (D900): the galaxy drawn in short slices. How a slice's rows are chosen, what a slice
// teaches about the card's costs, and the costs the computer test keeps for a card. (The slices themselves are timed
// on the card in the test browser: e2e/galaxy-studio.e2e.ts, GALAXY_STUDIO_ONLY=slices.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guessCosts, GUARD_MS, keepCosts, seedCosts, SLICE_AIM, SliceCosts, sliceRows, sliceUnits, splitTime } from '../src/space/galaxy-slices.ts';
import { estimates, galaxyCardLine, galaxyCardText } from '../src/space/galaxy-card-test.ts';

test('a slice holds as many rows as fit its time: by the rows\' measured costs where known, else at the costliest pixel lately (D900)', () => {
  // Unknown rows: 1,000 px a row at 0.01 ms a pixel is 10 ms a row, so four rows make 40 ms.
  assert.equal(sliceRows(0, 100, 1000, 40, 0.01, null), 4);
  // Known rows: the empty sky above a galaxy costs little, its middle much.
  const rowMs = new Float32Array(100);
  rowMs.fill(0.5, 0, 50); rowMs.fill(20, 50, 100);
  assert.equal(sliceRows(0, 100, 1000, 40, 0.01, rowMs), 50, 'all the cheap rows in one slice (and not the costly one after them)');
  assert.equal(sliceRows(50, 100, 1000, 40, 0.01, rowMs), 2);
  // Never none, even a row costlier than a slice; never past the last row.
  assert.equal(sliceRows(10, 100, 1000, 40, 1, null), 1);
  assert.equal(sliceRows(98, 100, 1000, 40, 0.0001, null), 2);
  assert.equal(sliceUnits(200000, 40, 0.0016), 25000, 'the stars a share at a time');
  assert.equal(sliceUnits(10, 40, 0.0016), 10);
  assert.equal(sliceUnits(10, 40, 100), 1);
});

test('a slice\'s time is shared among its parts by what each was expected to cost (D900)', () => {
  assert.deepEqual(splitTime(30, [{ est: 10 }, { est: 20 }]), [10, 20]);
  assert.deepEqual(splitTime(30, [{ est: 0 }, { est: 0 }]), [15, 15]);
});

test('the costs learned: the costliest lately (the 90th percentile of the last 64), the first guess a floor until a costly slice (D900)', () => {
  const c = new SliceCosts(guessCosts(true));
  // (No less than the guess until a slice nearly as costly is seen: cheap sky first says little.)
  for (let i = 0; i < 10; i++) c.learn('work', 1, 1000);
  assert.equal(c.unit('work'), guessCosts(true).work);
  // The galaxy's middle takes most slices (they are sized by cost): its cost is the one used.
  for (let i = 0; i < 40; i++) c.learn('work', 40, 1000);
  assert.ok(Math.abs(c.unit('work') - 0.04) < 1e-9, `the costliest (${c.unit('work')})`);
  // One slice that waited behind other drawing does not make the next ones tiny.
  c.learn('work', 400, 1000);
  assert.ok(Math.abs(c.unit('work') - 0.04) < 1e-9, `not the one slow slice (${c.unit('work')})`);
  // A costlier part, many slices of it: taken.
  for (let i = 0; i < 20; i++) c.learn('work', 90, 1000);
  assert.ok(Math.abs(c.unit('work') - 0.09) < 1e-9);
  // A render's long stretch of empty sky after it: never less than half the costliest level seen (D900).
  const r = new SliceCosts(guessCosts(true));
  for (let i = 0; i < 40; i++) r.learn('render', 90, 1000);
  assert.ok(Math.abs(r.unit('render') - 0.09) < 1e-9);
  for (let i = 0; i < 200; i++) r.learn('render', 2, 1000);
  assert.ok(Math.abs(r.unit('render') - 0.045) < 1e-9, `half the costliest (${r.unit('render')})`);
  // (D912) Other work's floor comes back down while slices stay within their time: not at once (a short stretch of
  // sky keeps most of it), and never so far that the costliest level ever seen would make a slice last over a second.
  for (let i = 0; i < 8; i++) c.learn('work', 2, 1000);
  assert.ok(c.unit('work') > 0.035, `most of it kept a while (${c.unit('work')})`);
  for (let i = 0; i < 400; i++) c.learn('work', 2, 1000);
  assert.ok(Math.abs(c.unit('work') - (0.09 * SLICE_AIM) / GUARD_MS) < 1e-9, `down to the guard (${c.unit('work')})`);
  // After a slow spell, cheaper work at its own cost again: the 3D does not stay slow for the session (D911).
  const after = new SliceCosts(guessCosts(true));
  for (let i = 0; i < 64; i++) after.learn('map', 40, 1000);
  for (let i = 0; i < 300; i++) after.learn('map', 5, 1000);
  assert.ok(Math.abs(after.unit('map') - 0.005) < 1e-9, `its own cost (${after.unit('map')})`);
  // (A card faster than the guess: after 64 slices, its own.)
  const fast = new SliceCosts(guessCosts(true));
  for (let i = 0; i < 64; i++) fast.learn('work', 1, 1000);
  assert.ok(Math.abs(fast.unit('work') - 0.001) < 1e-9);
  // Without a graphics card a guess near the test browser's; on a card a tenth of it.
  assert.ok(guessCosts(false).work < guessCosts(true).work / 5);
});

test('the costs the computer test measured are kept for that card alone (D900)', () => {
  const kept = new Map<string, string>();
  const store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } };
  assert.equal(seedCosts('Card A', store), null);
  const units = { work: 1e-4, render: 3e-4, map: 1e-5, stars: 2e-5, quick: 1e-5, clouds: 3e-6 };
  keepCosts('Card A', units, store);
  assert.deepEqual(seedCosts('Card A', store), units);
  assert.equal(seedCosts('Card B', store), null, 'not for another card');
  kept.set('mapmaker.galaxyCardCosts', JSON.stringify({ renderer: 'Card A', units: { ...units, work: -1 } }));
  assert.equal(seedCosts('Card A', store), null, 'not when spoilt');
  // (Kept before look 2's clouds, D904: their cost taken from the maps'.)
  const { clouds: _, ...before } = units;
  kept.set('mapmaker.galaxyCardCosts', JSON.stringify({ renderer: 'Card A', units: before }));
  assert.deepEqual(seedCosts('Card A', store), { ...before, clouds: before.map * 0.15 });
});

test('the computer test\'s times turned into the studio\'s: every slice within its time, about N s here (D900)', () => {
  const t = {
    renderer: 'Test card', soft: false, width: 1252, height: 1013, small: [384, 311] as [number, number], map: 2048, stars: 200000,
    firstUse: 900, program: 420, maps: [40, 40, 40, 20], firstPass: 60, firstSample: [40, 40, 60], sample: [40, 40, 40], smallSample: [10], render: [30, 30],
    quick: 50, memory: { asked: 704, held: 704 }, units: { work: 1e-4, render: 3e-4, map: 1e-5, stars: 1e-5, quick: 1e-5, clouds: 2e-6 },
    before: { work: 1e-4, render: 3e-4, map: 1e-5, stars: 1e-5, quick: 1e-5, clouds: 2e-6 },
  };
  const e = estimates(t);
  assert.equal(e.newPart, 0.42);
  assert.ok(Math.abs(e.newShape! - 0.2) < 1e-9, 'its maps and the first pass over them');
  assert.equal(e.sample, 0.12);
  assert.ok(e.slices!.within && e.slices!.most === 60 && e.slices!.others === 40 && e.slices!.count === 13);
  // (The first sample over new maps may be longer, where the card prepares its reading of them: said apart.)
  const once = estimates({ ...t, firstSample: [40, 180, 60] }).slices!;
  assert.ok(once.within && once.most === 180 && once.others === 40);
  // At rest: the maps, 40 samples, 24 of the small copy.
  assert.ok(Math.abs(e.sharp! - (0.2 + 40 * 0.12 + 24 * 0.01)) < 1e-9);
  assert.ok(!estimates({ ...t, render: [120] }).slices!.within, 'a slice over 100 ms is found');
  assert.ok(SLICE_AIM < 100);
  // (D3029) What the window says: of a new galaxy first, or that it takes longer than was waited for; results kept from before as they were.
  const says = (o: object): [string, string] => [galaxyCardLine({ ok: true, ...e, ...o }), galaxyCardText({ ok: true, ...e, ...o })[1]];
  assert.match(says({ finished: { seconds: 14.2, over: false } })[0], /^A new galaxy's finished picture about 14 s after you let go, a soft one at once; one of a galaxy made before the new look about 5\.2 s after$/);
  assert.match(says({ finished: { seconds: 14.2, over: false } })[1], /^  A new galaxy at \d+ x \d+, from letting go of a dial to its finished picture: about 14 s$/);
  assert.match(says({ finished: { seconds: 120, over: true } })[0], /^A new galaxy's finished picture more than 2 minutes after/);
  // (D3030) And, where they were timed, when its other pictures are there, how long its programs took, how smoothly it turns.
  const all = { seconds: 11.2, over: false, first: 0.42, shapes: 2.3, programs: 3.4, turning: 58.6 };
  assert.match(says({ finished: all })[0], /^A new galaxy's finished picture about 11 s after you let go, a soft one after 0\.4 s, 59 pictures a second as you turn it; one of a galaxy made before the new look about 5\.2 s after$/);
  assert.match(says({ finished: all })[1], /to its finished picture: a soft picture after 0\.4 s, all its shapes after 2\.3 s, about 11 s; its drawing programs were 3\.4 s in the making, the first time; turned, 59 new pictures a second$/);
  // (D3031) From near the disc's edge too, and how long after it was asked for such a picture is there.
  const moved = { ...all, side: 59.7, late: [11.4, 17.8] as [number, number] };
  assert.match(says({ finished: moved })[0], /, 59 pictures a second as you turn it \(60 from near its edge\); one of a galaxy/);
  assert.match(says({ finished: moved })[1], /; turned, 59 new pictures a second \(60 from near its edge\), each there 11 ms after it was asked for, one in ten over 18 ms$/);
  assert.match(says({ finished: { seconds: 120, over: true, first: 1.4, shapes: 38 } })[1], /: a soft picture after 1\.4 s, all its shapes after 38 s, more than 2 minutes$/);
  assert.match(says({})[0], /^A new kind of part about 0\.4 s here, a new shape about 0\.2 s, the picture sharp about 5\.2 s after you let go$/);
});
