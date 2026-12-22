// (D7003) How border changes look: the project's look and an event's, what a shot takes of them, the stage's clock and
// its examples.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { setEventChangeLook, setProjectChangeLook } from '../src/domain/change-look-commands.ts';
import { DEFAULT_TRANSITIONS, TRANSITION_LOOKS, withTransitionLook } from '../src/presentation/sequence.ts';
import { changeSetOf, eventChangeLook, followsProject, fullLook, movedAs, projectChangeLook, shotOwnLook, withProjectLook, withSet } from '../src/presentation/change-look.ts';
import { FADE, REST_AFTER, REST_BEFORE, StageClock } from '../src/ui/stage-clock.ts';
import { momentsOf, orderOf } from '../src/ui/kept-frames.ts';
import { SAMPLES, SAMPLE_COLOURS, eventChange, eventScene, lookNow, maskOf, sampleScene, sceneAt, scenePace, worldWithLook } from '../src/ui/look-samples.ts';
import { lonLatToVec } from '../src/geo-kernel/vec.ts';
import { gregorian, compare } from '../src/core-time/index.ts';

test('a setting changed by hand is kept beside the look it comes from; set back, nothing is kept', () => {
  const l = withSet({ look: 'blitz', set: {} }, { front: { width: 6 }, soft: 0.4 });
  assert.deepEqual(l, { look: 'blitz', set: { front: { width: 6 }, soft: 0.4 } });
  assert.equal(fullLook(l).front.color, fullLook({ look: 'blitz', set: {} }).front.color, 'the rest of Blitz');
  const plain = fullLook({ look: 'blitz', set: {} });
  assert.deepEqual(withSet(withSet(l, { front: { width: plain.front.width } }), { soft: plain.soft }), { look: 'blitz', set: {} });
  assert.deepEqual(withSet({ look: 'clean', set: { front: { dash: 'dashed' } } }, { front: { dash: 'solid' } }).set, {});
  assert.deepEqual(changeSetOf({ soft: 9, wakeColor: 'red', easing: 'x', front: { dash: 'dotted', width: 'a' } }), { soft: 1, front: { dash: 'dotted' } }, 'what cannot be read is left out');
});

test('the project\'s look: for shots without one of their own; undone in one step; without it nothing is other than before', () => {
  const world = new World();
  cmd.seedProject(world, 'P');
  const tr = { ...DEFAULT_TRANSITIONS };
  assert.equal(projectChangeLook(world), null);
  assert.equal(withProjectLook(world, tr), tr, 'the very same settings');
  const done = setProjectChangeLook(world, { look: 'blitz', set: { seconds: 3 } });
  assert.deepEqual([withProjectLook(world, tr).look, withProjectLook(world, tr).roughness, withProjectLook(world, tr).seconds], ['blitz', 0.5, 3]);
  assert.equal(withProjectLook(world, { ...tr, seconds: 2 }).seconds, 2, 'a length set for the shot stays');
  const ink = withTransitionLook(tr, 'ink');
  assert.equal(withProjectLook(world, ink), ink, 'a shot with a look keeps it');
  const clean = shotOwnLook(withTransitionLook(withProjectLook(world, tr), 'clean'));
  assert.ok(!followsProject(clean) && withProjectLook(world, clean) === clean, 'Clean chosen for a shot stays clean');
  world.applyDiffs(done.diffs.map((d) => ({ ...d, before: d.after, after: d.before })).reverse());
  assert.equal(projectChangeLook(world), null);
});

test('a ready-made look chosen for a shot brings no dashes over from the project\'s', () => {
  const t = shotOwnLook({ ...withTransitionLook(DEFAULT_TRANSITIONS, 'ink'), front: { ...DEFAULT_TRANSITIONS.front, dash: 'dotted', glowColor: '#112233' }, wakeColor: '#445566' });
  assert.ok(!('dash' in t.front) && !('glowColor' in t.front) && !('wakeColor' in t) && t.lookOwn);
});

test('recorded movements: an event\'s look given now moves them, one from before does not; the project\'s only the plain front', () => {
  const was = { style: 'border', origin: null, maxDist: 0, easing: 'smooth', angle: 0 } as unknown as Parameters<typeof movedAs>[2], fade = { ...was, style: 'fade' } as typeof was;
  assert.equal(movedAs(undefined, null, was), null);
  assert.equal(movedAs({ look: 'dissolve', set: {}, whole: false }, { look: 'fade', set: {} }, was), null);
  assert.equal(movedAs({ look: 'dissolve', set: {}, whole: true }, null, fade)?.style, 'dissolve');
  assert.equal(movedAs(undefined, { look: 'dissolve', set: {} }, was)?.style, 'dissolve');
  assert.equal(movedAs(undefined, { look: 'dissolve', set: {} }, fade), null, 'a fade asked for stays one');
});

test('the stage\'s clock: a rest, the change, a rest, the first picture back, and again; held and set by hand', () => {
  const c = new StageClock();
  let rounds = 0, back = false, last = c.shown, most = 0;
  for (let i = 0; i < 60 * 8; i++) { c.tick(1 / 60); if (c.shown < last) { rounds++; assert.ok(back, 'only after the first picture came back'); back = false; } if (c.returning > 0.9) back = true; if (c.shown > last) most = Math.max(most, c.shown - last); last = c.shown; }
  assert.equal(rounds, Math.floor(8 / (REST_BEFORE + 1.5 + REST_AFTER)));
  assert.ok(most < 1 / 60 + 1e-9, 'no jump on the way');
  c.to(0.75); c.setLength(3);
  assert.equal(c.shown, 1.5, 'another length: as far through as before');
  c.hold(true); c.tick(1); assert.equal(c.shown, 1.5); c.hold(false);
  c.setSpeed(2); c.tick(0.5); assert.equal(c.shown, 2.5);
  c.setLoop(false); c.tick(1); assert.ok(!c.playing && c.shown === 3 && c.returning === 0);
  c.play(true); assert.equal(c.shown, 0, 'played again from the start');
  assert.ok(FADE < REST_AFTER);
});

test('the examples: one land takes the other\'s, the same at every visit; an event tells whether it changes a border', () => {
  for (const { id } of SAMPLES) {
    const sc = sampleScene(id), layer = sc.layerIds[0], owners = (t: typeof sc.dates[0]) => [...sc.engine.partitionState(sc.spaceId, layer, t).values()].filter((x) => x.value && sc.gainers.has(x.value)).length;
    const before = gregorian.parse('1999')!.instant, all = [...sc.engine.partitionState(sc.spaceId, layer, before).values()].filter((x) => x.value).length;
    assert.ok(owners(sc.dates[0]) > owners(before) && all >= 2, id);
    const arr = sc.world.arrangement(sc.spaceId);
    for (const [f, st] of sc.engine.partitionState(sc.spaceId, layer, before)) if (st.value) assert.ok(arr.faceArea(f) < 0.05, `${id}: no land inside out`);
    assert.equal(sampleScene(id, [SAMPLE_COLOURS[0], SAMPLE_COLOURS[1]]), sc);
    const ev = sc.world.all('event').find((e) => e.name.startsWith('One takes'))!;
    const ch = eventChange(sc.world, sc.engine, sc.spaceId, ev.id)!;
    assert.deepEqual([ch.layerIds, ch.gainers.size, ch.kept.size, ch.dates.length], [[layer], 1, 2, 1], id);
  }
  const sc = sampleScene('line'), none = cmd.createEvent(sc.world, { name: 'A death', start: gregorian.parse('2001')!.instant }).result as string;
  assert.equal(eventChange(sc.world, new Engine(sc.world), sc.spaceId, none), null);
});

test('an event\'s change is still found when later borders cut the land it took', () => {
  const sc = sampleScene('ragged'), w = sc.world, ev = w.all('event').find((e) => e.name.startsWith('One takes'))!, was = eventChange(w, sc.engine, sc.spaceId, ev.id)!;
  const later = cmd.createEvent(w, { name: 'A cut', start: gregorian.parse('2050')!.instant }).result as string;
  const ring = ([[-1, -5], [1, -5], [1, 5], [-1, 5]] as Array<[number, number]>).map(([lon, lat]) => lonLatToVec(lon, lat));
  cmd.paintTerritory(w, sc.engine, { spaceId: sc.spaceId, layerId: sc.layerIds[0], snap: 1e-7, ring, value: null, mode: { kind: 'new', eventId: later } });
  const now = eventChange(w, sc.engine, sc.spaceId, ev.id)!;
  assert.deepEqual([[...now.kept].sort(), now.dates.length], [[...was.kept].sort(), 1]);
  assert.ok(now.points.length > 0 && eventChange(w, sc.engine, sc.spaceId, later));
});

test('a scene with several dates plays them one after another, twelve seconds in all at most', () => {
  const day = (n: string) => gregorian.parse(n)!.instant, sc = { ...sampleScene('line'), dates: [day('2000'), day('2001'), day('2002')] };
  assert.deepEqual(scenePace(sc, 1.5), { each: 1.5, total: 4.5 });
  assert.equal(scenePace(sc, 30).total, 30);
  assert.equal(scenePace(sc, 6).total, 12);
  const m = sceneAt(sc, null, 1.5, 2.25);
  assert.equal(compare(m.t, sc.dates[1]), 0);
  assert.deepEqual([m.transitions.secondsSince(sc.dates[0]), m.transitions.secondsSince(sc.dates[1]), m.transitions.secondsSince(sc.dates[2])], [Infinity, 0.75, -Infinity]);
});

test('an event\'s own look over the project\'s, and back', () => {
  const world = new World();
  cmd.seedProject(world, 'P');
  const id = cmd.createEvent(world, { name: 'E', start: gregorian.parse('2000')!.instant }).result as string;
  setProjectChangeLook(world, { look: 'soft', set: {} });
  assert.deepEqual([lookNow(world, id).look?.look, lookNow(world, id).own], ['soft', false]);
  setEventChangeLook(world, id, { look: 'ink', set: { soft: 0.1 } });
  assert.deepEqual(eventChangeLook(world.get('event', id)!.presentation), { look: 'ink', set: { soft: 0.1 }, whole: true });
  setEventChangeLook(world, id, null);
  assert.equal(eventChangeLook(world.get('event', id)!.presentation), null);
  assert.ok(TRANSITION_LOOKS.length === 10);
});

test('a look only pointed at: seen on the stage\'s world, the project\'s own untouched', () => {
  const sc = sampleScene('bay'), ev = sc.world.all('event').find((e) => e.name.startsWith('One takes'))!, alone = eventScene(sc.world, sc.engine, sc.spaceId, ev.id)!;
  const seen = worldWithLook(alone.world, ev.id, { look: 'blitz', set: {} });
  assert.deepEqual([lookNow(seen, ev.id).look?.look, lookNow(alone.world, ev.id).look, seen.all('event').length], ['blitz', null, sc.world.all('event').length]);
  assert.notEqual(seen.revision, alone.world.revision);
  const mask = maskOf(alone, { look: 'blitz', set: {} });
  assert.deepEqual(mask.scene.world.all('entity').filter((e) => e.color === '#ffffff').length, 1);
  assert.equal(lookNow(mask.scene.world, ev.id).look?.set.front?.show, false);
});

test('a slow example\'s moments: thirty a second, fewer when long; coarse first, each once', () => {
  assert.deepEqual([momentsOf(1.5), momentsOf(3), momentsOf(12)], [45, 90, 120]);
  const o = orderOf(45);
  assert.deepEqual(o.slice(0, 4), [0, 45, 8, 16]);
  assert.deepEqual([...o].sort((a, b) => a - b), Array.from({ length: 46 }, (_, i) => i));
});
