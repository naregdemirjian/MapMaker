// Many strikes at once (D13002, the disasters overhaul's step 2): a brushed set of nuclear strikes is one thing with a
// look, changed in one command and one undo; one kept from before stays as it was until it is given a look; its
// strikes are rows of numbers, the same whenever asked, each with its own lot; pressing the map finds it; a film's
// seconds for thousands come from a few askings; and where signs crowd, none lies over another.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { disasterThings, disasterAt, strikesOn, strikeCount } from '../src/domain/disaster-things.ts';
import { setStrikes, lotsOf, oneStrike, setSeconds, setYields, setWords, strikeSeed, strikeAt } from '../src/domain/disaster-sets.ts';
import { Crowd, thinOf, signRoom, signShares, yieldShare } from '../src/domain/disaster-many.ts';
import { strikeLot } from '../src/domain/disaster-looks.ts';
import { appearanceChecked } from '../src/domain/disaster-looks.ts';
import type { DisasterLook } from '../src/domain/disasters.ts';
import { gregorian, compare } from '../src/core-time/index.ts';

async function project() {
  const { World } = await import('../src/world-model/world.ts');
  const cmd = await import('../src/domain/commands.ts');
  const { invertDiffs } = await import('../src/world-model/schema.ts');
  const world = new World();
  const { spaceId } = cmd.seedProject(world, 'Sets').result;
  const t = gregorian.fromCivil({ year: 2031, month: 3, day: 14 });
  const brush = (o: { look?: DisasterLook; count?: number; disaster?: 'nuclear' | 'earthquake'; path?: Array<[number, number]>; seed?: number } = {}) =>
    cmd.addDisasterScatter(world, { spaceId, disaster: o.disaster ?? 'nuclear', least: 100, most: 1000, windDeg: 70, path: o.path ?? [[2, 48], [14, 52]], widthKm: 300, count: o.count ?? 300, spreadDays: 0.25, t, seed: o.seed ?? 7, ...(o.look ? { look: o.look } : {}) });
  const things = () => [...disasterThings(world).values()];
  const hidden = (id: string) => disasterThings(world).get(id)!.parts.map((p) => !!p.source.hidden);
  return { world, cmd, invertDiffs, spaceId, t, brush, things, hidden };
}
const withLook = (a: 'symbol' | 'realistic' | 'rings', extras = {}): DisasterLook => ({ wind: 'changing', ground: 'all', ...appearanceChecked({ appearance: a, extras }) });
const after = (t: { day: number; ms: number }, days: number) => { const ms = t.ms + Math.round(days * 86_400_000); return { day: t.day + Math.floor(ms / 86_400_000), ms: ((ms % 86_400_000) + 86_400_000) % 86_400_000 }; };

test('nuclear strikes brushed with a look are one thing: counted as many, none of its conditions drawn, changed and taken away as one', async () => {
  const { world, cmd, invertDiffs, spaceId, brush, things, hidden } = await project();
  brush({ look: withLook('symbol') });
  assert.equal(things().length, 1, 'one thing, not three hundred');
  const th = things()[0];
  assert.deepEqual([th.kind, th.set?.count, th.set?.least, th.set?.most, th.parts.length, th.look?.appearance], ['nuclear', 300, 100, 1000, 3, 'symbol']);
  assert.match(th.name, /^300 × nuclear strike \(/);
  assert.equal(setWords(th.set!.count), 'An attack of 300 nuclear strikes');
  assert.deepEqual(hidden(th.id), [true, true, true], 'the map draws it from its recipe: no condition shown');
  assert.equal(strikeCount(strikesOn(world, spaceId)), 300);
  // Its look, in one command and one undo; what is shown with it is the map's own drawing, so its conditions stay hidden.
  const done = cmd.setDisasterLooks(world, [th.id], { appearance: 'realistic', extras: { smoke: true, fallout: true } });
  const now = things()[0];
  assert.deepEqual([things().length, now.id, now.look?.appearance, now.look?.extras, now.set?.count], [1, th.id, 'realistic', { smoke: true, fallout: true }, 300]);
  assert.deepEqual(hidden(th.id), [true, true, true]);
  assert.deepEqual(setStrikes(now.set!), setStrikes(th.set!), 'the same strikes at the same places');
  world.applyDiffs(invertDiffs(done.diffs));
  assert.deepEqual([things()[0].look?.appearance, things()[0].look?.extras], ['symbol', undefined], 'one undo takes it back');
  // With single strikes on the same map: all at once, the name counts strikes.
  cmd.addDisaster(world, { spaceId, disaster: 'nuclear', size: 500, windDeg: 60, at: [30, 50], t: th.t!, seed: 3, look: { wind: 'changing', ground: 'all', burst: 'air', rings: false, zones: false, air: false, ...appearanceChecked({ appearance: 'symbol' }) } });
  const all = cmd.setDisasterLooks(world, strikesOn(world, spaceId).map((x) => x.id), { appearance: 'rings' });
  assert.equal(all.label, 'Look of 301 nuclear strikes');
  assert.deepEqual(things().map((x) => x.look?.appearance), ['rings', 'rings']);
  // Its sizes and places are the brush's: not changed from the panel. Its moment is; taking it away takes all of it, and one undo brings it back.
  assert.throws(() => cmd.updateDisaster(world, th.id, { size: 500 }), /brush them anew/);
  assert.throws(() => cmd.moveDisaster(world, th.id, [10, 10]), /stay where they were brushed/);
  const later = after(th.t!, 3);
  cmd.retimeDisaster(world, th.id, later);
  assert.equal(compare(disasterThings(world).get(th.id)!.t!, later), 0);
  const gone = cmd.removeDisaster(world, th.id);
  assert.equal(things().length, 1);
  world.applyDiffs(invertDiffs(gone.diffs));
  assert.deepEqual(things().map((x) => x.set?.count ?? 1).sort(), [1, 300]);
});

test('a brushed set kept from before is one thing drawn as before, until it is given a look; other kinds stay loose', async () => {
  const { world, cmd, invertDiffs, brush, things, hidden } = await project();
  // (Before step 2 a brush stored three conditions with no tag: the same is stored today without a look.)
  brush({});
  const kept = () => JSON.stringify([...world.all('feature')].sort((x, y) => (x.id < y.id ? -1 : 1)));
  const before = kept();
  assert.equal(things().length, 1);
  const th = things()[0];
  assert.ok(th.id.startsWith('old:set:'));
  assert.deepEqual([th.look?.appearance, th.set?.count, th.set?.least, th.set?.most], [undefined, 300, 100, 1000], 'no look named; its yields read back from its blast');
  assert.deepEqual(hidden(th.id), [false, false, false], 'drawn by its three conditions, as before');
  assert.equal(kept(), before, 'looking at it changes nothing kept');
  // Its button pressed: a Symbol, its conditions no longer drawn, the same strikes; one undo and it is as it was, to the letter.
  const done = cmd.setDisasterLooks(world, [th.id], {});
  const now = things()[0];
  assert.deepEqual([things().length, now.look?.appearance, now.set?.count, now.set?.least, now.set?.most], [1, 'symbol', 300, 100, 1000]);
  assert.deepEqual(hidden(now.id), [true, true, true]);
  assert.deepEqual(setStrikes(now.set!), setStrikes(th.set!));
  world.applyDiffs(invertDiffs(done.diffs));
  assert.equal(kept(), before);
  // Two sets side by side are two things; earthquakes brushed stay conditions of their own.
  brush({ path: [[40, 55]], count: 40, seed: 9 });
  brush({ disaster: 'earthquake', count: 20, path: [[100, 30]] });
  assert.deepEqual(things().map((x) => [x.kind, x.set?.count]).sort(), [['nuclear', 300], ['nuclear', 40]]);
});

test("a set's strikes are rows of numbers, the same whenever asked, each with a lot of its own", async () => {
  const { brush, things } = await project();
  brush({ look: withLook('realistic'), count: 1000 });
  const set = things()[0].set!, s = setStrikes(set);
  assert.equal(s.n, 1000);
  assert.strictEqual(setStrikes({ ...set, scatter: { ...set.scatter, path: set.scatter.path.map((p) => [p[0], p[1]] as [number, number]) } }), s, 'kept while the recipe stays');
  assert.ok(s.span > 0 && s.span <= 0.25 + 1e-9 && s.delay.every((d) => d >= 0 && d <= s.span));
  assert.ok(s.kt.every((kt) => kt >= 100 - 1e-3 && kt <= 1000 + 1e-3) && new Set(s.kt).size > 5, 'uneven yields between the least and the most');
  assert.equal(new Set(s.seed).size, 1000, 'no two strikes draw the same lot');
  assert.ok(s.box[0] <= s.box[2] && s.box[1] <= s.box[3] && s.lon.every((v) => v >= s.box[0] && v <= s.box[2]));
  // Each one's lot is the single strike's lot of its number, number for number.
  const lots = lotsOf(s);
  for (const j of [0, 1, 499, 999]) {
    const one = strikeLot(s.seed[j]);
    assert.deepEqual([lots.cloud[j], lots.burn[j], lots.fires[j]], [one.cloud, one.burn, one.fires]);
    for (const k of ['turn', 'scale', 'pace', 'reach', 'tone', 'stretch', 'flicker'] as const) assert.ok(Math.abs(lots[k][j] - one[k]) < 1e-6, `${k} of strike ${j}`);
  }
  // No repetition: within a hundred neighbours every cloud, burn, turn and pace comes up.
  assert.equal(new Set(Array.from(lots.cloud.subarray(0, 100))).size, 8);
  assert.equal(new Set(Array.from(lots.burn.subarray(0, 100))).size, 4);
  assert.ok(new Set(Array.from(lots.turn.subarray(0, 100)).map((v) => v.toFixed(2))).size > 80);
  assert.equal(strikeSeed(7, 3), strikeSeed(7, 3));
  assert.notEqual(strikeSeed(7, 3), strikeSeed(8, 3));
  assert.deepEqual(setYields(0.9 * 10, [0.5, 1]), [125, 1000]);
  const single = oneStrike([10, 20], 300, 77);
  assert.deepEqual([single.n, single.lon[0], single.lat[0], single.kt[0], single.delay[0], single.span], [1, 10, 20, 300, 0, 0]);
});

test('pressing the map finds a set by any of its strikes that has struck, in each look', async () => {
  const { world, cmd, spaceId, t, brush, things } = await project();
  brush({ look: withLook('symbol'), count: 200 });
  const th = things()[0], s = setStrikes(th.set!);
  const first = s.delay.indexOf(Math.min(...s.delay)), last = s.delay.indexOf(Math.max(...s.delay));
  const at = (j: number, when: { day: number; ms: number }, nearKm = 8) => disasterAt(world, spaceId, when, s.lon[j], s.lat[j], nearKm, undefined, compare);
  const end = after(t, 1);
  for (const look of ['symbol', 'realistic', 'rings'] as const) {
    cmd.setDisasterLooks(world, [th.id], { appearance: look });
    assert.equal(at(first, end), th.id, look);
    assert.equal(at(last, end), th.id, look);
  }
  assert.equal(disasterAt(world, spaceId, end, -120, -40, 8, undefined, compare), null, 'not from the other side of the world');
  assert.equal(disasterAt(world, spaceId, after(t, -1), s.lon[first], s.lat[first], 8, undefined, compare), null, 'not before it begins');
  // The nearest strike that has struck, within its own reach.
  const hit = strikeAt(s, s.lon[5], s.lat[5], () => 5, () => true);
  assert.deepEqual([hit?.j, hit?.km], [5, 0]);
  assert.equal(strikeAt(s, s.lon[5], s.lat[5], () => 5, (j) => j !== 5 && false), null);
});

test("a film's seconds for every strike of a set come from a few askings, and are the same whenever made", () => {
  // (A film's clock: seconds since a moment, at a steady pace, with a stretch where time stands still, as a pause does.)
  let asked = 0;
  const clock = (d: number) => { asked++; return d < 0.1 ? 40 - 100 * d : d < 0.15 ? 30 : 30 - 100 * (d - 0.15); };
  const of = setSeconds(0.25, clock);
  assert.ok(asked <= 49);
  for (const d of [0, 0.01, 0.0999, 0.12, 0.2, 0.25]) assert.ok(Math.abs(of(d) - clock(d)) < 0.11, `at ${d}: ${of(d)} for ${clock(d)}`);
  const again = setSeconds(0.25, clock);
  for (let i = 0; i <= 1000; i++) assert.equal(of((0.25 * i) / 1000), again((0.25 * i) / 1000));
  // Before the film reaches a moment its seconds are not a number of seconds: asked exactly there, never spread between.
  const edge = setSeconds(1, (d) => (d > 0.5 ? Infinity : 10 * (0.5 - d)));
  assert.equal(edge(0.75), Infinity);
  assert.ok(Math.abs(edge(0.25) - 2.5) < 1e-9);
  assert.equal(edge(0.501), Infinity);
  assert.equal(setSeconds(0, () => 3)(0), 3);
});

test('where strikes crowd, signs never lie over one another: the largest keep their place, the others shrink and give way to points of light', () => {
  // A throng: two hundred signs of 20 to 34 points within a square of 300.
  let st = 12345;
  const rnd = () => { st = (Math.imul(st, 1103515245) + 12345) >>> 0; return st / 4294967296; };
  const n = 200, x = new Float32Array(n), y = new Float32Array(n), size = new Float32Array(n);
  for (let i = 0; i < n; i++) { x[i] = 300 * rnd(); y[i] = 300 * rnd(); size[i] = 20 + 14 * rnd(); }
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => size[b] - size[a]);
  const { scale, share } = signShares(x, y, size, order, null, n);
  const shown = order.filter((i) => share[i] > 0.5);
  assert.ok(shown.length >= 20 && shown.length < n, `${shown.length} signs shown of ${n}`);
  assert.equal(share[order[0]], 1, 'the largest keeps its place');
  assert.equal(scale[order[0]], 1);
  for (const i of shown) for (const j of shown) {
    if (i >= j) continue;
    const gap = Math.hypot(x[i] - x[j], y[i] - y[j]) - 0.5 * (size[i] * scale[i] * share[i] + size[j] * scale[j] * share[j]);
    assert.ok(gap > -0.2 * Math.min(size[i], size[j]), `signs ${i} and ${j} overlap by ${-gap}`);
  }
  assert.ok(share.every((v, i) => v >= 0 && v <= 1 && (v === 0 || (scale[i] >= 0.6 - 1e-6 && scale[i] <= 1 + 1e-6))));
  // Alone, a sign is whole; a small move of the map changes shares a little, not all at once.
  const lone = signShares([10, 500], [10, 500], [24, 24], [0, 1], null, 2);
  assert.deepEqual([...lone.share, ...lone.scale], [1, 1, 1, 1]);
  let before = 1;
  for (let d = 30; d >= 4; d -= 0.5) {
    const two = signShares([0, d], [0, 0], [24, 24], [0, 1], null, 2), now = two.share[1] * two.scale[1];
    assert.ok(now <= before + 1e-6 && before - now < 0.2, `at ${d}: ${now} after ${before}`);
    before = now;
  }
  assert.equal(before, 0, 'one sign on top of another: a point of light');
  // How crowded a place is: counted smoothly, read back where it was added.
  const crowd = new Crowd(400, 300, 26);
  for (let i = 0; i < 50; i++) crowd.add(100 + (i % 5), 100 + (i % 7));
  assert.ok(crowd.near(102, 103) > 10 && crowd.near(300, 250) === 0 && crowd.near(-500, 0) === 0);
  assert.ok(Math.abs(crowd.near(102, 103) - crowd.near(103, 103)) < 3, 'no jump between neighbours');
  assert.deepEqual([thinOf(0), thinOf(1), thinOf(1000)], [1, 1, 0.3]);
  assert.ok(thinOf(4) > thinOf(9) && thinOf(9) > thinOf(30));
  assert.deepEqual([signRoom(1), signRoom(20)], [1, 0]);
  assert.ok(yieldShare(100) < yieldShare(1000) && yieldShare(1000) === 1 && yieldShare(1e6) === 1.6 && yieldShare(1) === 0.62);
});
