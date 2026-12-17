// Skyline (D419): heights for the buildings round a peak, from the peak, the footprint and a draw by lot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { createFlatPlan, addThings, thingsIn, updateThing, type Thing, type NewThing } from '../src/domain/flat.ts';
import { heightOf, useKinds } from '../src/domain/flat-kinds.ts';
import { skylineOf, skylineOnMap, fallAt, skyAt, heightStep, shadowOf, lightOf, SKYLINE_ASK, HEIGHT_STEPS, type Peak } from '../src/domain/flat-skyline.ts';

/** A city of 6 by 6 km: a building every 30 m, its footprint 60 to 900 m² by a fixed draw; kept by the square km. */
function city(): { w: World; sp: string } {
  const w = new World();
  cmd.seedProject(w, 'P');
  const sp = createFlatPlan(w, { name: 'City', width: 6000, height: 6000 }).result;
  const things: NewThing[] = [];
  let a = 7;
  const rnd = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; };
  for (let x = -2985; x < 3000; x += 30) for (let y = -2985; y < 3000; y += 30) {
    const s = Math.sqrt(60 + 840 * rnd() ** 2) / 2;
    things.push({ kind: 'building', props: { cls: 'house' }, geom: [x - s, y - s, x + s, y - s, x + s, y + s, x - s, y + s] });
  }
  addThings(w, sp, things, 'A city', { packed: true, symmetry: false });
  return { w, sp };
}
const all = (w: World, sp: string): Thing[] => { useKinds(w); return thingsIn(w, sp, [-3000, -3000, 3000, 3000]).filter((t) => t.kind === 'building'); };
const mid = (t: Thing) => [(t.geom[0] + t.geom[4]) / 2, (t.geom[1] + t.geom[5]) / 2];
const nine = (hs: number[]) => { const s = hs.slice().sort((p, q) => p - q); return s[Math.floor((s.length - 1) * 0.9)]; };

test('how heights fall away from a peak; the colour steps; the shadow at an hour', () => {
  assert.equal(fallAt(0), 1);
  assert.ok(fallAt(0.2) < 0.6 && fallAt(0.2) > fallAt(0.5) && fallAt(0.5) > fallAt(1));
  assert.equal(fallAt(1.01), 0);
  const peaks: Peak[] = [{ x: 0, y: 0, height: 200, reach: 2000 }, { x: 1000, y: 0, height: 80, reach: 400 }];
  assert.equal(skyAt(peaks, 0, 0), 200);
  assert.equal(skyAt(peaks, 1000, 0), 80, 'the higher of what the peaks allow');
  assert.equal(skyAt(peaks, 0, 2500), 0);
  assert.equal(heightStep(null), 0);
  assert.equal(heightStep(6), 0);
  assert.equal(heightStep(HEIGHT_STEPS[0]), 1);
  assert.equal(heightStep(900), HEIGHT_STEPS.length);
  const noon = shadowOf(12), morning = shadowOf(8), evening = shadowOf(17);
  assert.ok(Math.abs(noon[0]) < 1e-9 && Math.abs(noon[1] - 1) < 1e-6, 'at noon a shadow falls north, as long as the building is high (45°)');
  assert.ok(morning[0] < 0 && evening[0] > 0, 'west in the morning, east in the evening');
  assert.ok(Math.hypot(...evening) > Math.hypot(...shadowOf(15)), 'longer late in the day');
  assert.deepEqual(shadowOf(23), [0, 0]);
  // The light on the walls of the tilted map: from the sun's side; with no hour, from the south-west.
  assert.ok(Math.abs(lightOf(12)[0]) < 1e-9 && Math.abs(lightOf(12)[1] + 1) < 1e-9, 'at noon from the south');
  assert.ok(lightOf(16)[0] < 0 && lightOf(8)[0] > 0);
  assert.deepEqual(lightOf(null), [-0.6, -0.8]);
  assert.deepEqual(lightOf(23), [-0.6, -0.8]);
});

test('a skyline round one peak: as real skylines fall away; most stay low; one step, undone whole', () => {
  const { w, sp } = city();
  const before = all(w, sp);
  assert.equal(before.length, 40000);
  const peak: Peak = { x: 0, y: 0, height: 200, reach: 2000 };
  const made = skylineOf(w, sp, [peak], SKYLINE_ASK);
  const inside = before.filter((t) => Math.hypot(...mid(t)) <= 2000).length;
  assert.equal(made.inside, inside);
  // As many stay as asked (half) and a few more (those that would rise by less than a metre).
  assert.ok(made.rises.length / inside <= 0.5 && made.rises.length / inside > 0.44, `rise: ${made.rises.length} of ${inside}`);
  assert.equal(made.tallest, 200);
  const r = skylineOnMap(w, made);
  assert.equal(r.result, made.rises.length);
  const after = all(w, sp);
  assert.equal(after.length, 40000);
  const h = (t: Thing) => heightOf(t) ?? 4;
  const ring = (lo: number, hi: number) => after.filter((t) => { const d = Math.hypot(...mid(t)); return d >= lo && d < hi; }).map(h);
  // Real skylines round a tower of 200 m: nine in ten under 136 m within 150 m, under 50 m at 300 to 600 m, under 26 m at 1 to 2 km.
  const near = nine(ring(0, 150)), middle = nine(ring(300, 600)), far = nine(ring(1000, 2000));
  assert.ok(near > 100 && near < 170, `within 150 m: ${near}`);
  assert.ok(middle > 38 && middle < 64, `300 to 600 m: ${middle}`);
  assert.ok(far > 19 && far < 33, `1 to 2 km: ${far}`);
  // Beside the tower more than half still stand under 30 m (the real share: 56 in 100).
  const by = after.filter((t) => Math.abs(mid(t)[0]) <= 125 && Math.abs(mid(t)[1]) <= 125).map(h);
  const low = by.filter((v) => v < 30).length / by.length;
  assert.ok(low > 0.5 && low < 0.72, `under 30 m beside the tower: ${low}`);
  // The larger rise above the smaller.
  const area = (t: Thing) => (t.geom[2] - t.geom[0]) ** 2;
  const risen = after.filter((t) => t.props.sky === 1), stay = after.filter((t) => t.props.sky !== 1 && Math.hypot(...mid(t)) <= 2000);
  const mean = (l: number[]) => l.reduce((s, v) => s + v, 0) / l.length;
  assert.ok(mean(risen.map(area)) > 1.5 * mean(stay.map(area)));
  assert.ok(risen.every((t) => Number.isInteger(t.props.height)), 'whole metres');
  // Outside the reach nothing is touched.
  assert.ok(after.filter((t) => Math.hypot(...mid(t)) > 2000).every((t) => t.props.height === undefined && t.props.sky === undefined));
  // The same again changes nothing; another draw changes some; undone, the city is as it was.
  const again = skylineOf(w, sp, [peak], SKYLINE_ASK);
  assert.equal(again.rises.length + again.back.length, 0);
  assert.throws(() => skylineOnMap(w, again), /No building here would change/);
  const other = skylineOf(w, sp, [peak], { ...SKYLINE_ASK, seed: 2 });
  assert.ok(other.rises.length > 1000 && other.back.length > 1000, 'another draw: some rise that stayed, some go back');
  w.applyDiffs(invertDiffs(r.diffs));
  assert.ok(all(w, sp).every((t) => t.props.height === undefined && t.props.sky === undefined));
});

test('heights set by hand are kept, or not; all low: an earlier skyline is taken back', () => {
  const { w, sp } = city();
  const hall = addThings(w, sp, [{ kind: 'building', props: { cls: 'hall', height: 40 }, geom: [-30, -30, 30, -30, 30, 30, -30, 30] }]).result[0];
  const find = (id: string) => { useKinds(w); return thingsIn(w, sp, [-100, -100, 100, 100]).find((t) => t.id === id)!; };
  const peak: Peak = { x: 0, y: 0, height: 120, reach: 500 };
  const kept = skylineOf(w, sp, [peak], SKYLINE_ASK);
  assert.equal(kept.kept, 1);
  skylineOnMap(w, kept);
  assert.equal(find(hall).props.height, 40);
  assert.equal(find(hall).props.sky, undefined);
  // Not kept: it is the largest at the peak, so it stands as high as the peak says.
  const not = skylineOf(w, sp, [peak], { ...SKYLINE_ASK, keepHand: false });
  assert.equal(not.kept, 0);
  skylineOnMap(w, not);
  assert.equal(find(hall).props.height, 120);
  assert.equal(find(hall).props.sky, 1);
  // A locked building stays.
  updateThing(w, hall, { props: { locked: true } });
  const locked = skylineOf(w, sp, [{ ...peak, height: 60 }], SKYLINE_ASK);
  assert.equal(locked.locked, 1);
  assert.ok(locked.rises.every((e) => e.t.id !== hall));
  // Everything low: what a skyline gave goes back to its kind's height (a peak's own building keeps the peak's).
  const none = skylineOf(w, sp, [peak], { ...SKYLINE_ASK, low: 100 });
  assert.ok(none.back.length > 100);
  skylineOnMap(w, none);
  const left = all(w, sp).filter((t) => t.props.sky === 1);
  assert.ok(left.length <= 2, `still given a height: ${left.length}`);
  // No peak, or a peak on nothing: nothing to do.
  assert.equal(skylineOf(w, sp, [], SKYLINE_ASK).inside, 0);
});
