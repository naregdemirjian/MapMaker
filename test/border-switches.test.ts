// The switches of a map's border moves, and an older map switched over as a whole (docs/research/borders/PLAN.md,
// sections 7 and 10; D9008): what each does to the history and to a film, that the history works its moves out anew the
// moment one is switched, that Undo brings everything back exactly, and that nothing made before is touched unasked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { Engine, type TransitionSpec } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan } from '../src/domain/flat.ts';
import { createFlatStart } from '../src/domain/flat-starts.ts';
import { borderMovesOf, playWay, movesWorkedOutAnew } from '../src/domain/border-settings.ts';
import { setBorderMoves, oldWorkOf, switchMapOver, hasBorderMoves } from '../src/domain/border-switches.ts';
import { gregorian, add, diffMs, instant, type Instant } from '../src/core-time/index.ts';
import { defaultShot, timeAt, shotTransitions, type ShotSettings } from '../src/presentation/sequence.ts';
import { movingFilm, filmOver } from '../src/presentation/film-moves.ts';
import { transitionOptions, visibleLayers } from '../src/presentation/export-driver.ts';
import { MapRenderer } from '../src/render-engine/map-renderer.ts';
import { mapPlaysMoves } from '../src/ui/border-play.ts';
import { ring } from './helpers.ts';

const base = gregorian.fromCivil({ year: 1900, month: 1, day: 1 }), START = instant(-Infinity, 0), on = (d: number): Instant => add(base, d);
const cam = { lon: 8, lat: 3, zoom: 4, rotation: 0, projection: 'equirectangular' as const };
const YEAR = 365;

/** West takes Middle's strips one after another, on these days. `end`: each change's event lasts so long. */
function strips(days: number[], spec: (k: number) => TransitionSpec | null = () => null, end: (k: number) => number | null = () => null) {
  const w = new World(), spaceId = cmd.seedProject(w, 'Switches').result.spaceId, layerId = w.all('layer')[0].id, engine = new Engine(w);
  const ent = (name: string) => cmd.createEntity(w, { type_id: 'polity', name }).result, W = ent('West'), M = ent('Middle');
  const paint = (x0: number, x1: number, value: string, mode: cmd.EditMode, transition: TransitionSpec | null = null) => cmd.paintTerritory(w, engine, { spaceId, layerId, ring: ring([[x0, 0], [x1, 0], [x1, 5], [x0, 5]]), value, snap: 1e-7, mode, transition });
  paint(0, 2, W, { kind: 'correct', t: START });
  paint(2, 4 + 2 * days.length + 4, M, { kind: 'correct', t: START });
  const ids: string[] = [];
  days.forEach((d, k) => {
    const before = new Set(w.all('effect').map((e) => e.id)), len = end(k);
    const ev = cmd.createEvent(w, { name: `d${d}`, start: on(d), end: len === null ? null : on(d + len) }).result;
    paint(2 + 2 * k, 4 + 2 * k, W, { kind: 'new', eventId: ev }, spec(k));
    ids.push(w.all('effect').find((e) => !before.has(e.id))!.id);
  });
  return { w, engine, spaceId, layerId, ids };
}
const days = (a: Instant, b: Instant): number => Math.round(diffMs(a, b) / 86_400_000);
/** Everything in the project, to compare before and after an Undo (row by row: the tables keep no order of their own). */
const whole = (w: World): string[] => (['map_space', 'layer', 'event', 'effect', 'sequence', 'entity'] as const).flatMap((t) => w.all(t).map((r) => `${t} ${JSON.stringify(r)}`)).sort();
const undo = (w: World, r: cmd.CommandResult<unknown>): void => { w.applyDiffs(invertDiffs(r.diffs)); };

test('maps made from now on carry the marker for Play: globes, flat maps, city maps; not star maps', () => {
  const w = new World();
  const globe = cmd.seedProject(w, 'Marker').result.spaceId;
  assert.equal(playWay(borderMovesOf(w.get('map_space', globe))), 'all');
  const flat = createFlatPlan(w, { name: 'Town', width: 2000, height: 1500 }).result;
  assert.equal(mapPlaysMoves(w, flat), true, 'a flat map');
  assert.equal(mapPlaysMoves(w, cmd.createFlatMap(w, 'Before D380', 5).result), true, 'a flat map of the older kind');
  assert.equal(mapPlaysMoves(w, createFlatStart(w, { name: 'City', width: 2000, height: 1500 }, 'island', 7).result), true, 'a city from a start');
  assert.ok(hasBorderMoves(w.get('map_space', flat)) && hasBorderMoves(w.get('map_space', globe)));
});

test('a word on the map: one step for Undo, kept beside its other settings, taken away again', () => {
  const { w, spaceId } = strips([0]);
  const was = w.get('map_space', spaceId)!.settings, all = whole(w);
  const one = setBorderMoves(w, spaceId, { play: 'jump' }, 'x');
  assert.equal(one.diffs.length, 1);
  assert.equal(playWay(borderMovesOf(w.get('map_space', spaceId))), 'jump');
  assert.equal(mapPlaysMoves(w, spaceId), false);
  setBorderMoves(w, spaceId, { play: false }, 'x');
  assert.equal(playWay(borderMovesOf(w.get('map_space', spaceId))), 'recorded');
  setBorderMoves(w, spaceId, { play: true }, 'x');
  assert.deepEqual(JSON.parse(w.get('map_space', spaceId)!.settings), JSON.parse(was), 'the map\'s other settings are as they were');
  const two = setBorderMoves(w, spaceId, { outline: false }, 'x');
  assert.equal(borderMovesOf(w.get('map_space', spaceId)).outline, false);
  undo(w, two);
  setBorderMoves(w, spaceId, { play: undefined }, 'x');
  assert.equal('borderMoves' in JSON.parse(w.get('map_space', spaceId)!.settings), false, 'no word left: nothing is kept');
  undo(w, one); // (Back from the first step's own record.)
  assert.deepEqual(whole(w), all);
});

test('which switches make the history work its moves out anew', () => {
  const st = (m?: object) => JSON.stringify({ basemap: 'none', ...(m ? { borderMoves: m } : {}) });
  assert.equal(movesWorkedOutAnew(st(), st({ play: true })), false);
  assert.equal(movesWorkedOutAnew(st({ outline: false }), st()), false);
  assert.equal(movesWorkedOutAnew(st(), st({ keepLengths: true })), false, 'on is what it is with nothing said');
  assert.equal(movesWorkedOutAnew(st(), st({ keepLengths: false })), true);
  assert.equal(movesWorkedOutAnew(st({ full: true }), st({ full: true, play: 'jump' })), false);
  assert.equal(movesWorkedOutAnew(st({ full: true }), st()), true);
});

test('"a length I set is never cut short", switched off and on: the history follows at once, Undo too', () => {
  // West takes a strip that takes four years to change hands; two years on it takes the next one.
  const { w, engine, spaceId, ids } = strips([0, 2 * YEAR], (k) => (k ? null : { style: 'border', for: { n: 4, unit: 'year' }, inTurn: true }));
  const end = (): number => days(on(0), engine.arrivalOf(ids[0])!.end);
  assert.equal(end(), 1460, 'kept: its four years');
  const off = setBorderMoves(w, spaceId, { keepLengths: false }, 'x');
  assert.equal(end(), 730, 'cut short: done when the next one sets off');
  undo(w, off);
  assert.equal(end(), 1460);
  setBorderMoves(w, spaceId, { keepLengths: false }, 'x');
  assert.equal(end(), 730);
  // The change's own word wins over the map's.
  const spec = JSON.parse(w.get('effect', ids[0])!.transition!) as TransitionSpec;
  cmd.setEffectTransition(w, ids[0], { ...spec, keep: true });
  assert.equal(end(), 1460);
});

test('"each arrives before the next sets off", switched off: a stage takes its event\'s whole time', () => {
  const { w, engine, spaceId, ids } = strips([0, YEAR], () => ({ style: 'border', inTurn: true }), () => 5 * YEAR);
  const end = (): number => days(on(0), engine.arrivalOf(ids[0])!.end);
  assert.equal(end(), 365, 'a stage: until the next one sets off');
  const r = setBorderMoves(w, spaceId, { full: true }, 'x');
  assert.equal(end(), 1825, 'its event\'s whole time');
  assert.equal(days(on(0), engine.arrivalOf(ids[0])!.automatic), 1825, 'and that is what "Automatic" is');
  undo(w, r);
  assert.equal(end(), 365);
  // A change recorded before the overhaul takes no notice of either word.
  const old = strips([0, YEAR], () => ({ style: 'border' }), () => 5 * YEAR);
  const before = days(on(0), old.engine.arrivalOf(old.ids[0])!.end);
  setBorderMoves(old.w, old.spaceId, { full: true, keepLengths: false }, 'x');
  assert.equal(days(on(0), old.engine.arrivalOf(old.ids[0])!.end), before);
});

/** For how many frames of a film two moves are under way at once, for how many each change is, and the last frame with one. */
function under(w: World, engine: Engine, shot: ShotSettings): { two: number; frames: Map<string, number>; last: number } {
  const r = new MapRenderer(), layers = visibleLayers(w, shot), frames = new Map<string, number>();
  let two = 0, last = -1;
  for (let f = 0; f < shot.frames; f++) {
    const now = r.movesAt(w, engine, shot.spaceId, layers, timeAt(shot, f), transitionOptions(shot, f));
    if (now.length > 1) two++; if (now.length) last = f;
    for (const m of now) frames.set(m.effectId, (frames.get(m.effectId) ?? 0) + 1);
  }
  return { two, frames, last };
}

test('a film with the switch off: every change its full time, the next one waits, the film goes on until the last is done', () => {
  const { w, engine, spaceId, ids } = strips([0, 30, 60, 90]);
  const shot = defaultShot(spaceId, cam, on(0), on(90), 24, 3); // a change a second
  const each = movingFilm(w, engine, shot), a = under(w, engine, each);
  assert.equal(each.transitions!.full, undefined);
  assert.ok(a.two <= 1, 'on: one at a time (but for a frame on which one hands on to the next)');
  setBorderMoves(w, spaceId, { full: true }, 'x');
  const all = movingFilm(w, engine, shot), b = under(w, engine, all);
  assert.equal(all.transitions!.full, true, 'a film made on such a map takes the map\'s word');
  assert.ok(b.two >= 30, `off: two under way at once on ${b.two} frames`);
  for (const id of ids) assert.ok(b.frames.get(id)! >= 0.95 * 1.5 * 24, `${b.frames.get(id)} frames`);
  assert.ok((all.frames - 1 - b.last) / 24 >= 0.95, 'and it rests a second at the end');
  // The film made before the switch keeps its own word.
  assert.ok(under(w, engine, each).two <= 1);
});

test('with the switch off, a film of moves as recorded shows a march as the map does, whatever else is in the project', () => {
  // (Four steps recorded to last until the next one: by history's own dates they run on into each other. An event with its
  // own time on screen anywhere makes such a film ask its own clock, which eased each of them by itself.)
  const { w, engine, spaceId, ids } = strips([0, 30, 60, 90], (k) => ({ style: 'border', easing: 'smooth', inTurn: true, until: [base.day + 30 * (k + 1), 0] }));
  setBorderMoves(w, spaceId, { full: true }, 'x');
  cmd.setEventScreenSeconds(w, cmd.createEvent(w, { name: 'Elsewhere', start: on(5000), end: null }).result, 2);
  const film = { ...defaultShot(spaceId, cam, on(-10), on(130), 24, 10) };
  film.transitions = { ...film.transitions!, mode: 'recorded', full: true };
  const inRun = (f: number | null, t: Instant): string => { const r = new MapRenderer(); r.lastMoveNotes = []; r.movesAt(w, engine, spaceId, visibleLayers(w, film), t, f === null ? undefined : transitionOptions(film, f)); return r.lastMoveNotes.filter((n) => n.note === 'pace').map((n) => ids.indexOf(n.effectId)).join(','); };
  const seen = new Set<string>();
  for (let f = 0; f < film.frames; f += 4) { const t = timeAt(film, f), map = inRun(null, t); seen.add(map); assert.equal(inRun(f, t), map, `frame ${f}`); }
  assert.deepEqual([...seen].sort(), ['', '0', '1', '2', '3'], 'every step is a part of the march');
});

test('an older map switched over as a whole: it says how many of each, and Undo brings all of it back exactly', () => {
  const { w, engine, spaceId, ids } = strips([0, YEAR, 2 * YEAR], (k) => (k === 2 ? null : { style: 'border' }), () => 3 * YEAR);
  // As a project of before: no word on the map, a film that jumps between plain changes, one that does not move at all.
  setBorderMoves(w, spaceId, { play: undefined }, 'x');
  const film = (name: string, mode: 'recorded' | 'all' | 'instant'): string => {
    const st = defaultShot(spaceId, cam, on(0), on(3 * YEAR), 24, 6);
    const { inTurn: _t, ...tr } = shotTransitions(st);
    return cmd.createSequence(w, name, { ...st, transitions: { ...tr, mode } }).result;
  };
  const f1 = film('One', 'recorded'), f2 = film('Two', 'all'), f3 = film('Three', 'instant');
  // A film made now is new work: it is not counted.
  cmd.createSequence(w, 'Four', movingFilm(w, engine, defaultShot(spaceId, cam, on(0), on(3 * YEAR), 24, 6)));
  const old = oldWorkOf(w, spaceId);
  assert.deepEqual([old.changes.slice().sort(), old.films.slice().sort(), old.play], [[ids[0], ids[1]].sort(), [f1, f2].sort(), true]);
  const was = whole(w), ends = ids.map((id) => days(on(0), engine.arrivalOf(id)!.end));
  const r = switchMapOver(w, spaceId, (st) => filmOver(st as ShotSettings));
  assert.deepEqual(r.result, old, 'it says what it did');
  assert.deepEqual(oldWorkOf(w, spaceId), { changes: [], films: [], play: false }, 'nothing left to switch over');
  assert.equal(mapPlaysMoves(w, spaceId), true);
  assert.equal(days(on(0), engine.arrivalOf(ids[0])!.end), 365, 'the changes go in turn');
  for (const id of [f1, f2]) assert.equal(shotTransitions(JSON.parse(w.get('sequence', id)!.settings)).inTurn, true);
  assert.equal(JSON.parse(w.get('sequence', f3)!.settings).transitions.mode, 'instant', 'a film told to jump still jumps');
  undo(w, r);
  assert.deepEqual(whole(w), was, 'Undo: exactly as before');
  assert.deepEqual(ids.map((id) => days(on(0), engine.arrivalOf(id)!.end)), ends);
});

test('what was told by hand is not switched over: a change told "at once", a map told how its Play goes', () => {
  const { w, spaceId, ids } = strips([0, YEAR], (k) => (k ? { style: 'instant' } : { style: 'border', inTurn: false }), () => 3 * YEAR);
  setBorderMoves(w, spaceId, { play: false }, 'x');
  assert.deepEqual(oldWorkOf(w, spaceId), { changes: [], films: [], play: false });
  assert.equal(ids.length, 2);
});

test('a country annexed whole (D9013) is a change of land like any other: counted, switched over, and Undo brings it back', () => {
  const { w, engine, spaceId, layerId, ids } = strips([0]);
  const of = (name: string) => w.all('entity').find((e) => e.name === name)!.id;
  const ev = cmd.createEvent(w, { name: 'The end of Middle', start: on(YEAR), end: on(3 * YEAR) }).result;
  const id = cmd.annex(w, engine, { spaceId, layerId, eventId: ev, from: of('Middle'), to: of('West'), transition: { style: 'border' } }).result;
  setBorderMoves(w, spaceId, { play: undefined }, 'x');
  assert.deepEqual([w.get('effect', id)!.kind, w.get('effect', ids[0])!.transition], ['annex', '']);
  assert.deepEqual(oldWorkOf(w, spaceId), { changes: [id], films: [], play: true });
  const was = whole(w), r = switchMapOver(w, spaceId, (st) => filmOver(st as ShotSettings));
  assert.equal((JSON.parse(w.get('effect', id)!.transition) as TransitionSpec).inTurn, true);
  assert.deepEqual(oldWorkOf(w, spaceId), { changes: [], films: [], play: false });
  undo(w, r);
  assert.deepEqual(whole(w), was);
});
