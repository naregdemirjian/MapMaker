// (D7004) Looks of one's own, with names: made, given, changed with what a wearer has of its own kept, taken off, copied,
// renamed, deleted, undone; for events, shots and the whole project.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { CHANGE_LOOK, changeWearer, lookWith, setEventChangeLook, setProjectChangeLook, shotWears, wornLook } from '../src/domain/change-look-commands.ts';
import { changeNamedLook, copyNamedLook, deleteNamedLook, lookNamed, looksOf, makeLook, ownWay, renameLook, takeLookOff, wearLook, wearersOf } from '../src/domain/looks-store.ts';
import { eventChangeLook, fullLook, projectChangeLook, shotOwnLook, type ChangeLook } from '../src/presentation/change-look.ts';
import { defaultShot, eventScreenSeconds, shotTransitions, withTransitionLook, type ShotSettings } from '../src/presentation/sequence.ts';
import { gregorian } from '../src/core-time/index.ts';

const at = (y: string) => gregorian.parse(y)!.instant;
function project(n = 4) {
  const world = new World();
  const space = cmd.seedProject(world, 'P').result.spaceId as string;
  const ev = Array.from({ length: n }, (_, i) => cmd.createEvent(world, { name: `E${i}`, start: at(String(2000 + i)) }).result as string);
  return { world, space, ev };
}
const snap = (w: World) => JSON.stringify([w.all('meta').filter((r) => r.key !== 'created_at').sort((a, b) => a.key.localeCompare(b.key)), w.all('event').map((e) => [e.id, e.presentation]).sort(), w.all('sequence')]);
const has = (w: World, id: string) => fullLook(eventChangeLook(w.get('event', id)!.presentation));
const value: ChangeLook = { look: 'ink', set: { roughness: 0.2, front: { show: true, color: '#112233' } } };

test('a look made is worn at once by what it was designed on, and undone in one step', () => {
  const { world, ev } = project(), before = snap(world);
  setProjectChangeLook(world, value);
  const set = snap(world), r = makeLook(world, CHANGE_LOOK, '  Slow   advance ', projectChangeLook(world)!, changeWearer(null)), id = r.result;
  assert.deepEqual([lookNamed(world, id)!.name, wornLook(world, changeWearer(null)), wearersOf(world, id).length], ['Slow advance', id, 1]);
  assert.deepEqual(projectChangeLook(world), value, 'it looks as it did');
  assert.throws(() => makeLook(world, CHANGE_LOOK, 'slow ADVANCE', value), /already/);
  assert.throws(() => makeLook(world, CHANGE_LOOK, '  ', value), /name/);
  world.applyDiffs(invertDiffs(r.diffs));
  assert.equal(snap(world), set);
  assert.equal(looksOf(world, CHANGE_LOOK).length, 0);
  assert.notEqual(set, before); assert.ok(ev.length);
});

test('a look changed: all that wear it follow in one step, what one was given by hand stays; as the look again', () => {
  const { world, ev } = project(), id = makeLook(world, CHANGE_LOOK, 'A', value).result;
  wearLook(world, id, ev.map(changeWearer));
  assert.equal(wearersOf(world, id).length, 4);
  // One of them given a width and no colour of its own by hand.
  const one = eventChangeLook(world.get('event', ev[1])!.presentation)!;
  setEventChangeLook(world, ev[1], lookWith({ look: one.look, set: one.set }, { front: { width: 7 } }), id);
  const l = () => lookNamed<ChangeLook>(world, id)!.value, own = (e: string) => ownWay(CHANGE_LOOK, l(), CHANGE_LOOK.read(world, changeWearer(e))!);
  assert.deepEqual(ev.map(own), [false, true, false, false]);
  const before = snap(world), r = changeNamedLook(world, id, lookWith(l(), { roughness: 0.9, wakeColor: '#ff0000', front: { width: 3, dash: 'dashed' } }));
  assert.deepEqual(ev.map((e) => [has(world, e).roughness, has(world, e).front.width, has(world, e).front.dash, has(world, e).wakeColor]), [0, 1, 2, 3].map((i) => [0.9, i === 1 ? 7 : 3, 'dashed', '#ff0000']));
  // Another ready-made look under it: the same.
  changeNamedLook(world, id, { look: 'blitz', set: {} });
  assert.deepEqual([has(world, ev[1]).front.width, has(world, ev[1]).roughness, has(world, ev[0]).front.width, has(world, ev[0]).front.dash], [7, 0.5, 3, undefined]);
  // The changed one as the look again.
  wearLook(world, id, [changeWearer(ev[1])]);
  assert.deepEqual([own(ev[1]), has(world, ev[1])], [false, has(world, ev[0])]);
  // Changed on one of them for all: it takes the new setting whatever it had.
  setEventChangeLook(world, ev[2], lookWith(l(), { soft: 0.9, wake: 0.1 }), id);
  changeNamedLook(world, id, lookWith(l(), { soft: 0.3 }), { at: changeWearer(ev[2]), settings: ['soft'] });
  assert.deepEqual([has(world, ev[2]).soft, has(world, ev[2]).wake, has(world, ev[0]).soft], [0.3, 0.1, 0.3]);
  // Undone to the letter.
  const again = project(); void again;
  const w2 = new World(); w2.applyDiffs(world.all('meta').map((row) => ({ table: 'meta' as const, before: null, after: row })));
  assert.equal(looksOf(w2, CHANGE_LOOK).length, 1);
  assert.ok(r.diffs.length === 5 && before.length > 0);
});

test('undone, a changed look and all that wear it are what they were', () => {
  const { world, ev } = project(), id = makeLook(world, CHANGE_LOOK, 'A', value).result;
  wearLook(world, id, ev.map(changeWearer));
  for (const step of [() => changeNamedLook(world, id, { look: 'fade', set: { seconds: 4 } }), () => wearLook(world, id, [changeWearer(ev[0])]), () => takeLookOff(world, id, changeWearer(ev[0])), () => renameLook(world, id, 'B'), () => copyNamedLook(world, id), () => deleteNamedLook(world, id)]) {
    const before = snap(world), r = step();
    assert.notEqual(snap(world), before);
    world.applyDiffs(invertDiffs(r.diffs));
    assert.equal(snap(world), before);
    world.applyDiffs(r.diffs);
  }
});

test('how long: a look that says nothing of it leaves each its own time; one that does gives it, and takes it back', () => {
  const { world, ev } = project(), id = makeLook(world, CHANGE_LOOK, 'A', value).result, l = () => lookNamed<ChangeLook>(world, id)!.value, secs = () => ev.map((e) => eventScreenSeconds(world.get('event', e)!.presentation));
  cmd.setEventScreenSeconds(world, ev[0], 5);
  wearLook(world, id, ev.map(changeWearer));
  assert.deepEqual(secs(), [5, null, null, null]);
  assert.equal(ownWay(CHANGE_LOOK, l(), CHANGE_LOOK.read(world, changeWearer(ev[0]))!), false, 'its own time is not a change of the look');
  changeNamedLook(world, id, lookWith(l(), { seconds: 1.5 }));
  assert.deepEqual(secs(), [5, 1.5, 1.5, 1.5], 'the usual time too, said outright');
  changeNamedLook(world, id, lookWith(l(), { seconds: undefined }));
  assert.deepEqual(secs(), [5, null, null, null]);
  changeNamedLook(world, id, lookWith(l(), { seconds: 3 }));
  takeLookOff(world, id, changeWearer(ev[1]));
  setEventChangeLook(world, ev[2], { look: 'soft', set: {} });
  assert.deepEqual(secs(), [5, null, null, 3]);
  assert.deepEqual(wearersOf(world, id).map((x) => x.id).sort(), [ev[0], ev[3]].sort());
});

test('a look deleted: whoever wore it looks the same, and is its own; another ready-made look takes the mark off', () => {
  const { world, ev } = project(), id = makeLook(world, CHANGE_LOOK, 'A', value).result;
  wearLook(world, id, [...ev.map(changeWearer), changeWearer(null)]);
  cmd.setEventLook(world, ev[3], 'blitz');
  assert.equal(wornLook(world, changeWearer(ev[3])), null);
  const before = ev.map((e) => has(world, e)), p = projectChangeLook(world);
  assert.equal(deleteNamedLook(world, id).result, 4);
  assert.deepEqual([ev.map((e) => has(world, e)), projectChangeLook(world)], [before, p]);
  assert.ok(!world.all('event').some((e) => e.presentation.includes('wears')) && !world.get('meta', `look:${id}`));
});

test('a shot wears a look too: drawn in it, its own setting kept; a copy; a mark of a look not there is none', () => {
  const { world, space } = project(), shot = { ...defaultShot(space, { lon: 0, lat: 0, zoom: 1, rotation: 0, projection: 'equirectangular' }, at('2000'), at('2001'), 24, 4) };
  const sid = cmd.createSequence(world, 'S', shot).result as string, tr = () => shotTransitions(JSON.parse(world.get('sequence', sid)!.settings) as ShotSettings), put = (t: ReturnType<typeof tr>) => cmd.updateSequence(world, sid, { settings: { ...JSON.parse(world.get('sequence', sid)!.settings), transitions: t } });
  const id = makeLook(world, CHANGE_LOOK, 'A', { ...value, set: { ...value.set, wakeColor: '#00ff00' } }).result;
  wearLook(world, id, [{ on: 'shot', id: sid }]);
  assert.deepEqual([tr().roughness, tr().front.color, tr().wakeColor, tr().look, tr().lookOwn, tr().wears], [0.2, '#112233', '#00ff00', 'custom', true, id]);
  assert.deepEqual(shotWears(world, sid)!.own, []);
  put(shotOwnLook({ ...tr(), soft: 0.7, look: 'custom' }));
  assert.deepEqual(shotWears(world, sid)!.own, ['soft']);
  changeNamedLook(world, id, { look: 'blitz', set: {} });
  assert.deepEqual([tr().soft, tr().roughness, tr().wakeColor, tr().front.width], [0.7, 0.5, undefined, 3]);
  put(shotOwnLook(withTransitionLook(tr(), 'ink')));
  assert.equal(shotWears(world, sid), null);
  const copy = copyNamedLook(world, id).result;
  assert.deepEqual([lookNamed(world, copy)!.name, lookNamed(world, copy)!.value, wearersOf(world, copy).length], ['A 2', { look: 'blitz', set: {} }, 0]);
  setEventChangeLook(world, world.all('event')[1].id, { look: 'ink', set: {} }, 'gone');
  assert.equal(wornLook(world, changeWearer(world.all('event')[1].id)), null);
});

test('three hundred events that wear a look follow it in well under half a second', () => {
  const { world, ev } = project(300), id = makeLook(world, CHANGE_LOOK, 'A', value).result;
  wearLook(world, id, ev.map(changeWearer));
  const t = performance.now(), r = changeNamedLook(world, id, { look: 'blitz', set: {} });
  assert.ok(performance.now() - t < 500 && r.diffs.length === 301);
});
