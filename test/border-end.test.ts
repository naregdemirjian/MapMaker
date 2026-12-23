// Where a history ends, as its borders go (docs/research/borders/PLAN.md; D9014): Play, the years shown and a film of the
// whole go on until the last border has arrived, one that waits behind a longer move too. New work only; an event that
// has no date yet (D689) counts for nothing in it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { Engine, type TransitionSpec } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { gregorian, add, compare, diffMs, instant, NO_DATE, type Instant } from '../src/core-time/index.ts';
import { bordersOver, eventsOver, movingFilm, changesIn } from '../src/presentation/film-moves.ts';
import { defaultShot, timeAt } from '../src/presentation/sequence.ts';
import { transitionOptions, visibleLayers } from '../src/presentation/export-driver.ts';
import { MapRenderer } from '../src/render-engine/map-renderer.ts';
import { setBorderMoves } from '../src/domain/border-switches.ts';
import type { BorderMoveSettings } from '../src/domain/border-settings.ts';
import { store } from '../src/ui/store.ts';
import { ring } from './helpers.ts';

const base = gregorian.fromCivil({ year: 1900, month: 1, day: 1 }), START = instant(-Infinity, 0), on = (d: number, ms = 0): Instant => ({ day: add(base, d).day, ms });
const moves = (days: number): TransitionSpec => ({ style: 'border', easing: 'smooth', inTurn: true, for: { n: days, unit: 'day' } });

/** West takes Middle's strips one after another, on these days; how each is recorded as moving; the map's own word on its border moves. */
function strips(days: Array<Instant | number>, spec: (k: number) => TransitionSpec | null, said: BorderMoveSettings) {
  const w = new World(), spaceId = cmd.seedProject(w, 'The end').result.spaceId, layerId = w.all('layer')[0].id, engine = new Engine(w);
  setBorderMoves(w, spaceId, { play: undefined, ...said }, 'The map');
  const ent = (name: string) => cmd.createEntity(w, { type_id: 'polity', name }).result, W = ent('West'), M = ent('Middle');
  const paint = (x0: number, x1: number, value: string, mode: cmd.EditMode, transition: TransitionSpec | null = null) => cmd.paintTerritory(w, engine, { spaceId, layerId, ring: ring([[x0, 0], [x1, 0], [x1, 5], [x0, 5]]), value, snap: 1e-7, mode, transition });
  paint(0, 2, W, { kind: 'correct', t: START });
  paint(2, 4 + 2 * days.length + 4, M, { kind: 'correct', t: START });
  const evs = days.map((d, k) => { const ev = cmd.createEvent(w, { name: `step ${k}`, start: typeof d === 'number' ? on(d) : d, end: null }).result; paint(2 + 2 * k, 4 + 2 * k, W, { kind: 'new', eventId: ev }, spec(k)); return ev; });
  return { w, engine, spaceId, layerId, evs };
}
/** The years the history spans, as the whole program reads them: Play's end among them. */
function yearsOf(h: { w: World; engine: Engine; spaceId: string }): { from: number; to: number } {
  store.world = h.w; store.engine = h.engine; store.spaceId = h.spaceId;
  const y = store.historyYears()!, dayOf = (x: number) => Math.round((x - 1970) * 365.2425) - base.day;
  return { from: dayOf(y.start), to: dayOf(y.end) };
}

test('the history is over when its last border has arrived', () => {
  const h = strips([0, 30], (k) => (k ? moves(60) : null), { play: true });
  assert.equal(compare(bordersOver(h.w, h.engine, h.spaceId)!, on(90)), 0);
  assert.deepEqual(yearsOf(h), { from: 0, to: 90 });
  // Told to take longer: at once.
  cmd.updateEvent(h.w, h.evs[1], { start: on(40) });
  assert.deepEqual(yearsOf(h), { from: 0, to: 100 });
  // Plain changes alone: on the last one's date; at an hour of that day, the day must have come to its end.
  assert.deepEqual(yearsOf(strips([0, 30], () => null, { play: true })), { from: 0, to: 30 });
  assert.deepEqual(yearsOf(strips([0, on(30, 15 * 3_600_000)], () => null, { play: true })), { from: 0, to: 31 });
});

test('new work only: a map made before ends where it did, but for what is recorded the new way', () => {
  assert.equal(bordersOver(...at(strips([0, 30], () => null, {}))), null);
  const old = strips([0, 30], () => ({ style: 'border', easing: 'smooth', for: { n: 60, unit: 'day' } }) as TransitionSpec, {});
  assert.equal(compare(old.engine.arrivalOf(old.w.all('effect').at(-1)!.id, false)!.end, on(90)), 0, 'it moves for sixty days');
  assert.equal(bordersOver(...at(old)), null);
  assert.deepEqual(yearsOf(old), { from: 0, to: 30 });
  assert.equal(compare(bordersOver(...at(strips([0, 30], (k) => (k ? moves(60) : null), {})))!, on(90)), 0, 'the change is new work by itself');
  assert.equal(bordersOver(...at(strips([0, 30], () => moves(60), { play: 'jump' }))), null, 'borders that jump in Play are there on their dates');
});
const at = (h: { w: World; engine: Engine; spaceId: string }): [World, Engine, string] => [h.w, h.engine, h.spaceId];

test('one that waits behind a longer move arrives after its own date, and a film of the whole waits for it', () => {
  // The first step takes sixty days; the second sets off when half of them are over, for thirty: it waits at the border.
  const h = strips([0, 30], (k) => moves(k ? 30 : 60), { play: true }), last = eventsOver(h.w, h.engine, h.spaceId, h.evs, on(30)), late = diffMs(on(60), last) / 86_400_000;
  assert.ok(late > 4 && late < 15, `it arrives ${late} days after both dates`);
  const r = new MapRenderer(), layers = [h.layerId];
  assert.deepEqual(r.movesAt(h.w, h.engine, h.spaceId, layers, add(last, -1)).map((m) => compare(m.until!, last)), [0], 'the picture says so itself');
  assert.deepEqual(r.movesAt(h.w, h.engine, h.spaceId, layers, last), []);
  const film = movingFilm(h.w, h.engine, defaultShot(h.spaceId, { lon: 8, lat: 3, zoom: 4, rotation: 0, projection: 'equirectangular' }, on(-10), last, 24, 20)), n = film.frames - 1, under = (f: number) => r.movesAt(h.w, h.engine, h.spaceId, visibleLayers(h.w, film), timeAt(film, f), transitionOptions(film, f)).length;
  assert.equal(under(n), 0, 'everything has arrived in the film\'s last picture');
  assert.ok(under(Math.round(n * 0.8)) > 0);
  // The film of the first event alone does not wait for the second one's.
  assert.equal(compare(eventsOver(h.w, h.engine, h.spaceId, [h.evs[0]], on(0)), on(60)), 0);
});

test('an event with no date yet leaves the end, the years and a film as they are', () => {
  const h = strips([0, 30], (k) => (k ? moves(60) : null), { play: true }), film = () => { const s = movingFilm(h.w, h.engine, defaultShot(h.spaceId, { lon: 8, lat: 3, zoom: 4, rotation: 0, projection: 'equirectangular' }, on(0), on(90), 24, 10)); return { frames: s.frames, standing: s.standing, c: changesIn(h.w, h.engine, s) }; };
  const before = { over: bordersOver(...at(h)), years: yearsOf(h), film: film() };
  const x = cmd.createEvent(h.w, { name: 'Some day', start: NO_DATE, end: null }).result;
  assert.throws(() => cmd.paintTerritory(h.w, h.engine, { spaceId: h.spaceId, layerId: h.layerId, ring: ring([[6, 0], [8, 0], [8, 5], [6, 5]]), value: h.w.all('entity').find((e) => e.name === 'West')!.id, snap: 1e-7, mode: { kind: 'new', eventId: x }, transition: null }), 'no border changes in an event without a date');
  assert.deepEqual({ over: bordersOver(...at(h)), years: yearsOf(h), film: film() }, before);
  assert.deepEqual(new MapRenderer().movesAt(h.w, h.engine, h.spaceId, [h.layerId], on(60)).map((m) => compare(m.until!, on(90))), [0]);
});
