// Films made for the user show their borders moving (docs/research/borders/PLAN.md, section 9 step 6; D9008): what a new
// film is, how it stands at its ends, what stays as it was: the plain shot that also draws pictures of one date, and
// every film made before. Small histories through the engine; what is under way at a frame is asked of the renderer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { gregorian, add, addMs, compare, diffMs, instant, fromJSONValue, toJSONValue, type Instant } from '../src/core-time/index.ts';
import { defaultShot, timeAt, dateAt, dateShows, overlaysAt, textBoxState, screenSecondsSince, shotTransitions, DEFAULT_TEXT_BOX, DEFAULT_TRANSITIONS, type ShotSettings } from '../src/presentation/sequence.ts';
import { standingFrames, standingNeeded, datesWithin, STAND_BEFORE, REST_AFTER, FOR_THE_DATES } from '../src/presentation/film-standing.ts';
import { movingFilm, filmNow, filmOver, filmBack, broughtUpToDate, eventsOver, justAfter, secondsFor, standBy, wholeSeconds, changesIn } from '../src/presentation/film-moves.ts';
import { drawShotOverlays, frameSetup, layerPassDefs, transitionOptions, visibleLayers } from '../src/presentation/export-driver.ts';
import { shotsAcross } from '../src/domain/event-table.ts';
import { find } from '../src/domain/find.ts';
import { MapRenderer } from '../src/render-engine/map-renderer.ts';
import type { TransitionSpec } from '../src/temporal-engine/engine.ts';
import { setBorderMoves } from '../src/domain/border-switches.ts';
import { ring, rng } from './helpers.ts';

const base = gregorian.fromCivil({ year: 1900, month: 1, day: 1 }), START = instant(-Infinity, 0), on = (d: number): Instant => add(base, d);
const cam = { lon: 8, lat: 3, zoom: 4, rotation: 0, projection: 'equirectangular' as const };

/** West takes Middle's strips one after another, on these days; `spec`: how a change is recorded as moving. */
function strips(days: number[], spec: (k: number) => TransitionSpec | null = () => null) {
  const w = new World(), spaceId = cmd.seedProject(w, 'Films').result.spaceId, layerId = w.all('layer')[0].id, engine = new Engine(w);
  const ent = (name: string) => cmd.createEntity(w, { type_id: 'polity', name }).result, W = ent('West'), M = ent('Middle');
  const paint = (x0: number, x1: number, value: string, mode: cmd.EditMode, transition: TransitionSpec | null = null) => cmd.paintTerritory(w, engine, { spaceId, layerId, ring: ring([[x0, 0], [x1, 0], [x1, 5], [x0, 5]]), value, snap: 1e-7, mode, transition });
  paint(0, 2, W, { kind: 'correct', t: START });
  paint(2, 4 + 2 * days.length + 4, M, { kind: 'correct', t: START });
  const evs: string[] = [];
  const change = (d: number, k: number, how: TransitionSpec | null = null) => { const ev = cmd.createEvent(w, { name: `d${d}`, start: on(d), end: null }).result; evs.push(ev); paint(2 + 2 * k, 4 + 2 * k, W, { kind: 'new', eventId: ev }, how); return ev; };
  days.forEach((d, k) => change(d, k, spec(k)));
  return { w, engine, spaceId, layerId, evs, change };
}
const plain = (spaceId: string, from: number, to: number, seconds = 6) => defaultShot(spaceId, cam, on(from), on(to), 24, seconds);

/** What a film shows, in seconds: how long the borders stand before the first move, when the last is over, how long it then rests, its length. */
function seen(w: World, engine: Engine, shot: ShotSettings) {
  const r = new MapRenderer(), layers = visibleLayers(w, shot), n = shot.frames - 1;
  let first = -1, last = -1;
  for (let f = 0; f <= n; f++) if (r.movesAt(w, engine, shot.spaceId, layers, timeAt(shot, f), transitionOptions(shot, f)).length) { if (first < 0) first = f; last = f; }
  return { stands: first < 0 ? null : first / shot.fps, until: last / shot.fps, rests: (n - last) / shot.fps, length: n / shot.fps };
}

test('the plain shot stays as it is: pictures of one date show the map as on that date', () => {
  // (`defaultShot` also draws posters, small pictures, the globe's map, locators, Plan's pictures and flat sends.)
  const { w, engine, spaceId } = strips([0]);
  const shot = defaultShot(spaceId, cam, on(0), on(0), 24, 0);
  assert.equal(shot.transitions!.mode, 'recorded');
  assert.equal(shot.standing, undefined);
  assert.equal(shot.frames, 2);
  assert.deepEqual({ ...shot.transitions, front: { ...shot.transitions!.front } }, { ...DEFAULT_TRANSITIONS, inTurn: true });
  assert.equal(compare(timeAt(shot, 0), on(0)), 0, 'on the very day of a change');
  assert.deepEqual(new MapRenderer().movesAt(w, engine, spaceId, visibleLayers(w, shot), timeAt(shot, 0), transitionOptions(shot, 0)), [], 'nothing on its way: the change is done');
  assert.equal(filmNow(w, engine, shot), shot, 'nor is it changed when it is read');
  const six = plain(spaceId, 0, 30);
  assert.equal(six.frames, 144);
  assert.equal(six.standing, undefined);
});

test('a film stands in whole frames, and its dates keep their share', () => {
  assert.equal(standingFrames({ before: 0, after: 0 }, 24, 144), null);
  assert.deepEqual(standingFrames({ before: 1, after: 2.5 }, 24, 228), { before: 24, after: 60 });
  const cut = standingFrames({ before: 2, after: 6 }, 24, 97)!; // 4 seconds of film: 3 at most to stand
  assert.deepEqual(cut, { before: 18, after: 54 });
  assert.equal(standingFrames({ before: 5, after: 5 }, 24, 2), null, 'a film of two frames does not stand');
});

test('the dates of a film that stands: every frame its own moment, a change on the first date sets off when it has stood', () => {
  const shot: ShotSettings = { ...plain('x', 0, 30), frames: 229, standing: { before: 1, after: 2.5 } };
  shot.time = shot.time.map((k, i) => ({ ...k, frame: i ? 228 : 0 }));
  shot.overlays = shot.overlays.map((o) => ({ ...o, outFrame: 228 }));
  for (let f = 1; f < shot.frames; f++) assert.ok(compare(timeAt(shot, f - 1), timeAt(shot, f)) < 0, `frame ${f}`);
  assert.equal(compare(timeAt(shot, 24), on(0)), 0);
  assert.equal(compare(timeAt(shot, 228 - 60), on(30)), 0);
  assert.ok(Math.abs(diffMs(timeAt(shot, 0), on(0)) - 1000) <= 1, 'the last second of the day before, in the second it stands');
  assert.ok(Math.abs(diffMs(on(30), timeAt(shot, 228)) - 2500) <= 1);
  // What it says is its own first date and its own last.
  assert.equal(compare(dateAt(shot, 0), on(0)), 0);
  assert.equal(compare(dateAt(shot, 228), on(30)), 0);
  const said = (f: number) => overlaysAt(shot, f, timeAt(shot, f)).map((o) => o.text).join();
  assert.equal(said(0), '1 January 1900');
  assert.equal(said(228), '31 January 1900');
  assert.deepEqual(dateShows(shot, 'day', gregorian).months, ['January']);
  assert.ok(Math.abs(screenSecondsSince(shot, 24, on(0))) < 1e-3);
  assert.ok(Math.abs(screenSecondsSince(shot, 228, on(30)) - 2.5) < 1e-3);
  // A text from the first date to the last is there from the first frame to the last, and comes in and goes with the film.
  const box = { ...DEFAULT_TEXT_BOX, seconds: 0.5, timing: { by: 'history' as const, from: toJSONValue(on(0)) as [number, number], to: toJSONValue(on(30)) as [number, number] } };
  assert.deepEqual(textBoxState(shot, box, 0, timeAt(shot, 0)), { enter: 0, exit: 1 });
  assert.deepEqual(textBoxState(shot, box, 24, timeAt(shot, 24)), { enter: 1, exit: 1 });
  assert.deepEqual(textBoxState(shot, box, 200, timeAt(shot, 200)), { enter: 1, exit: 1 });
  assert.deepEqual(textBoxState(shot, box, 228, timeAt(shot, 228)), { enter: 1, exit: 0 });
  assert.equal(textBoxState(shot, { ...box, timing: { ...box.timing, from: toJSONValue(on(10)) as [number, number] } }, 24, timeAt(shot, 24)), null);
  // A film of one date alone: the date all but stands all through it.
  const one: ShotSettings = { ...shot, time: shot.time.map((k) => ({ ...k, at: toJSONValue(on(0)) })) };
  assert.equal(compare(timeAt(one, 100), on(0)), 0);
  assert.ok(diffMs(timeAt(one, 0), on(0)) <= 1000);
});

test('whatever tells a film\'s dates tells those it was given: the box of current events, Find, the table of events', () => {
  const { w, engine, spaceId, change } = strips([]), war = change(0, 0), later = change(30, 1);
  cmd.updateEvent(w, war, { name: 'The war', end: on(30) }); cmd.updateEvent(w, later, { name: 'The peace' });
  const film: ShotSettings = { ...movingFilm(w, engine, plain(spaceId, 0, 30)), overlays: [], eventsBox: { show: true, title: '', linger: 3, fade: 0.4 } }, last = film.frames - 1;
  assert.ok(film.standing!.before >= 1 && film.standing!.after >= 1, 'it stands at both ends');
  /** What the box says at a frame: its date, and each event with how clearly it is seen. */
  const says = (f: number, shot = film) => {
    const state: Record<string | symbol, unknown> = { globalAlpha: 1 }, said: Array<[string, number]> = [];
    const ctx: unknown = new Proxy(state, { get: (o, k) => (k === 'fillText' ? (text: string) => said.push([text, Number(o['globalAlpha'])]) : k === 'measureText' ? (text: string) => ({ width: text.length * 10 }) : k in o ? o[k] : () => {}) });
    drawShotOverlays(ctx as CanvasRenderingContext2D, 1920, 1080, w, shot, f, timeAt(shot, f), undefined, engine);
    return { date: said[0]![0], events: new Map(said.slice(1)) };
  };
  const day = (d: number) => gregorian.format(on(d), 'day');
  assert.equal(says(0).date, day(0), 'the first date from the first picture on, not the day before');
  assert.equal(says(last).date, day(30));
  let before = 0;
  for (let f = 1; f <= last; f++) {
    const now = says(f).events.get('The war') ?? 0;
    assert.ok(now >= before, `the event of the film comes in once and stays to the last picture (frame ${f}: ${now} after ${before})`);
    before = now;
  }
  assert.equal(before, 1);
  assert.ok(says(12).events.get('The war') === 1, 'it is there while the film stands');
  assert.equal(says(last - Math.round(film.standing!.after * film.fps) - 2).events.has('The peace'), false, 'what happens on the last date is not told early');
  assert.ok((says(last - 24).events.get('The peace') ?? 0) > 0);
  // A film that does not stand: as it always was.
  const old: ShotSettings = { ...film, standing: undefined };
  assert.deepEqual([says(0, old).date, says(0, old).events.get('The war') ?? 0, says(old.frames - 1, old).date, says(old.frames - 1, old).events.get('The war')], [day(0), 0, day(30), 1]);
  // Find says its dates, and the table of events which films show an event: the next one begins just after this one's last date.
  const id = cmd.createSequence(w, 'The film', film).result, next = cmd.createSequence(w, 'The next', movingFilm(w, engine, defaultShot(spaceId, cam, justAfter(on(30)), on(60)))).result;
  const got = find({ world: w, engine, events: [], land: null }, { words: 'film' }).find((x) => x.id === id)!;
  assert.deepEqual([got.start, got.end], [on(0), on(30)]);
  assert.deepEqual(shotsAcross(w, w.get('event', later)!), [id]);
  assert.deepEqual(shotsAcross(w, { ...w.get('event', later)!, end_day: on(31).day, end_ms: 0 }).sort(), [id, next].sort());
});

test('how long a film must stand, and how its dates fit in a length', () => {
  assert.deepEqual(standingNeeded(6, null), { before: 0, after: 0 }, 'nothing changes in it: it need not stand');
  assert.deepEqual(standingNeeded(6, { first: 0, last: 1, settles: 1.5 }), { before: STAND_BEFORE, after: 1.5 + REST_AFTER });
  assert.deepEqual(standingNeeded(10, { first: 0.05, last: 0.5, settles: 1.5 }), { before: 0.5, after: 0 }, 'what the dates leave counts');
  for (const total of [2, 5, 10, 60]) for (const c of [{ first: 0, last: 1, settles: 1.5 }, { first: 0.02, last: 0.98, settles: 2.2 }, { first: 0.4, last: 0.5, settles: 1 }, null]) {
    const d = datesWithin(total, c), n = standingNeeded(d, c);
    if (d > total * FOR_THE_DATES + 1e-6) assert.ok(Math.abs(d + n.before + n.after - total) < 0.05, `${total}: ${d} ${JSON.stringify(n)}`);
    assert.ok(d >= total * FOR_THE_DATES - 1e-9);
  }
});

test('a new film: it stands a second, every change moves, the last has its whole time, it rests a second', () => {
  const days = [0, 730, 1461, 2191, 2922, 3652], { w, engine, spaceId } = strips(days);
  const pad = Math.round(3652 * 0.02);
  const films: Array<[string, ShotSettings, number]> = [
    ['one event', plain(spaceId, 0, 30), 1], ['the six events', plain(spaceId, 0, 3652), 6], ['the whole history', plain(spaceId, -pad, 3652 + pad, 10), 6], ['a year in the middle', plain(spaceId, 700, 1065), 1],
  ];
  for (const [name, shot, many] of films) {
    const film = movingFilm(w, engine, shot), s = seen(w, engine, film);
    assert.equal(shotTransitions(film).mode, 'all');
    assert.equal(shotTransitions(film).inTurn, true);
    assert.ok(s.stands! >= 1 - 1 / 24 && s.stands! < 1.05 || name === 'a year in the middle', `${name} stands ${s.stands}`);
    assert.ok(s.rests >= 1, `${name} rests ${s.rests}`);
    // The last change's own time: from its date to rest.
    const last = changesIn(w, engine, film)!.last, setOff = -screenSecondsSince(film, 0, last);
    // (Alone, a second and a half; the last step of a run keeps the run's pace: here one every 1.2 seconds.)
    assert.ok(s.until - setOff >= (many > 1 ? 1.2 : 1.4), `${name}: the last change takes ${s.until - setOff}`);
    // Its dates take as long as they did.
    const st = standingFrames(film.standing!, film.fps, film.frames);
    assert.ok(Math.abs((film.frames - 1 - (st?.before ?? 0) - (st?.after ?? 0)) - (shot.frames - 1)) <= 1, name);
    // Every change of it is seen on its way.
    const r = new MapRenderer(), moved = new Set<string>();
    for (let f = 0; f < film.frames; f++) for (const m of r.movesAt(w, engine, spaceId, visibleLayers(w, film), timeAt(film, f), transitionOptions(film, f))) moved.add(m.effectId);
    assert.equal(moved.size, many, `${name}: ${moved.size} of ${many} changes seen moving`);
    assert.equal(filmNow(w, engine, film), film, `${name}: read again, the same`);
  }
});

test('a film in which nothing changes is as long as ever, and need not stand', () => {
  const { w, engine, spaceId } = strips([0]), shot = plain(spaceId, 100, 465), film = movingFilm(w, engine, shot);
  assert.equal(film.frames, shot.frames);
  assert.deepEqual(film.standing, { before: 0, after: 0, auto: 'both' });
  assert.deepEqual(film.time, shot.time);
});

test('a change recorded after the film was made is given its time too, within the film\'s length', () => {
  const h = strips([]), film = movingFilm(h.w, h.engine, plain(h.spaceId, 0, 365));
  assert.deepEqual(film.standing, { before: 0, after: 0, auto: 'both' });
  h.change(0, 0); h.change(365, 1);
  const now = filmNow(h.w, h.engine, film), s = seen(h.w, h.engine, now);
  assert.equal(now.frames, film.frames, 'its length stays');
  assert.deepEqual(now.time, film.time, 'its dates too');
  assert.ok(Math.abs(s.stands! - 1) < 0.06 && s.rests >= 1, JSON.stringify(s));
  assert.ok(s.until + screenSecondsSince(now, 0, on(365)) >= 1.4, 'the last change has its whole time');
  // What is set by hand stays.
  const mine: ShotSettings = { ...film, standing: { before: 0.25, after: 0, auto: 'after' } }, got = filmNow(h.w, h.engine, mine);
  assert.equal(got.standing!.before, 0.25);
  assert.ok(got.standing!.after > 2);
  const all: ShotSettings = { ...film, standing: { before: 2, after: 0 } };
  assert.equal(filmNow(h.w, h.engine, all), all);
});

test('a film too short for all of it: no change is left without time', () => {
  const { w, engine, spaceId } = strips([0, 365]), film = movingFilm(w, engine, plain(spaceId, 0, 365));
  const short: ShotSettings = { ...film, frames: 49, time: film.time.map((k, i) => ({ ...k, frame: i ? 48 : 0 })) };
  const now = filmNow(w, engine, short), s = seen(w, engine, now), setOff = -screenSecondsSince(now, 0, on(365));
  assert.equal(now.frames, 49);
  assert.ok(s.stands! > 0.2, JSON.stringify(s));
  assert.ok(s.until - setOff > 0.5, `the last change takes ${s.until - setOff} of a film of 2 seconds`);
});

test('the film of an event goes on until its border moves have arrived', () => {
  const { w, engine, spaceId, evs } = strips([0, 400], (k) => (k ? null : { style: 'border', easing: 'smooth', inTurn: true, for: { n: 90, unit: 'day' } }));
  assert.equal(compare(eventsOver(w, engine, spaceId, [evs[0]], on(30)), on(90)), 0);
  assert.equal(compare(eventsOver(w, engine, spaceId, [evs[0]], on(120)), on(120)), 0, 'never shorter than asked');
  assert.equal(compare(eventsOver(w, engine, spaceId, [evs[1]], on(430)), on(430)), 0);
  // A country annexed whole is waited for like any other change (D9013).
  const who = (name: string) => w.all('entity').find((e) => e.name === name)!.id, end = cmd.createEvent(w, { name: 'The end', start: on(800), end: null }).result;
  cmd.annex(w, engine, { spaceId, layerId: w.all('layer')[0]!.id, eventId: end, from: who('Middle'), to: who('West'), transition: { style: 'border', easing: 'smooth', inTurn: true, for: { n: 60, unit: 'day' } } });
  assert.equal(compare(eventsOver(w, engine, spaceId, [end], on(830)), on(860)), 0);
  // A change still on its way beyond the film's last date does not keep the film waiting.
  const film = movingFilm(w, engine, plain(spaceId, 0, 30));
  assert.ok((film.frames - 1) / film.fps < 8, `${film.frames / film.fps} seconds`);
});

test('a film that goes on from another does not show its last change again', () => {
  const { w, engine, spaceId } = strips([0, 365]), film = movingFilm(w, engine, { ...plain(spaceId, 0, 0), time: [{ frame: 0, at: toJSONValue(justAfter(on(365))), ease: 'linear' }, { frame: 143, at: toJSONValue(on(730)), ease: 'linear' }] });
  assert.equal(seen(w, engine, film).stands, null);
  assert.equal(film.frames, 144);
});

test('the whole history made again keeps what the user set', () => {
  const { w, engine, spaceId, change } = strips([0, 365 * 100]);
  const whole = (to: number) => plain(spaceId, -730, to, secondsFor((to + 730) / 365.2425));
  const made = (s: ShotSettings): ShotSettings => { const f = movingFilm(w, engine, s); return { ...f, madeSeconds: f.frames / f.fps }; };
  const film = made(whole(37230));
  change(365 * 200, 2);
  // Untouched: its dates and its length follow the history.
  const again = broughtUpToDate(w, engine, film, whole(73730));
  assert.equal(compare(fromJSONValue(again.time[1].at), on(73730)), 0);
  assert.ok(again.frames > film.frames + 200);
  assert.equal(again.time[1].frame, again.frames - 1);
  assert.equal(again.camera[1].frame, again.frames - 1);
  assert.equal(again.overlays[0].outFrame, again.frames - 1, 'the date is written to its last frame');
  assert.ok(seen(w, engine, filmNow(w, engine, again)).rests >= 1);
  // A length of the user's own, their pacing, their way of moving, their standing: kept.
  const mine: ShotSettings = { ...film, frames: 721, time: film.time.map((k, i) => ({ ...k, frame: i ? 720 : 0, ease: 'smooth' as const })), camera: film.camera.map((k, i) => ({ ...k, frame: i ? 720 : 0 })), overlays: film.overlays.map((o) => ({ ...o, outFrame: 720 })), transitions: { ...film.transitions!, mode: 'instant' }, standing: { before: 3, after: 0 } };
  const kept = broughtUpToDate(w, engine, mine, whole(73730));
  assert.equal(kept.frames, 721);
  assert.equal(kept.time[0].ease, 'smooth');
  assert.equal(kept.transitions!.mode, 'instant');
  assert.deepEqual(kept.standing, { before: 3, after: 0 });
  assert.equal(compare(fromJSONValue(kept.time[1].at), on(73730)), 0);
  // One made before the overhaul: as long as its dates take, as ever, and nothing new in it; a length of the user's own stays too.
  const { inTurn: _i, ...tr } = whole(37230).transitions!, old: ShotSettings = { ...whole(37230), transitions: { ...tr, mode: 'all' } };
  assert.equal(old.frames, Math.round(24 * wholeSeconds(old)));
  const oldAgain = broughtUpToDate(w, engine, old, whole(73730));
  assert.equal(oldAgain.standing, undefined);
  assert.equal(oldAgain.transitions!.inTurn, undefined);
  assert.equal(oldAgain.frames, whole(73730).frames);
  assert.equal(broughtUpToDate(w, engine, { ...old, frames: 1440 }, whole(73730)).frames, 1440);
});

test('a film made before, switched over by hand and back', () => {
  const { w, engine, spaceId } = strips([0, 365]);
  const { inTurn: _i, ...tr } = plain(spaceId, 0, 365).transitions!, old: ShotSettings = { ...plain(spaceId, 0, 365), transitions: { ...tr, seconds: 2 } };
  const over = filmOver(old), now = filmNow(w, engine, over);
  assert.equal(over.transitions!.mode, 'all');
  assert.equal(over.transitions!.inTurn, true);
  assert.equal(over.transitions!.seconds, 2, 'what was set stays');
  assert.equal(now.frames, old.frames, 'its length too');
  assert.deepEqual(now.time, old.time, 'and its dates');
  assert.ok(seen(w, engine, now).rests >= 1);
  assert.deepEqual(filmBack(over), old, 'back to exactly what it was');
  assert.equal(filmOver(over), over, 'once is enough');
  // Timed to the frame by hand (a camera on the move, a text that comes in): its dates stay on their frames.
  const cut: ShotSettings = { ...old, camera: [old.camera[0], { ...old.camera[1], camera: { ...cam, zoom: 6 } }] };
  assert.equal(filmOver(cut).standing, undefined);
  assert.equal(filmOver({ ...old, overlays: [{ ...old.overlays[0], inFrame: 20 }] }).standing, undefined);
  // Another way of moving chosen since is not taken away with the switch.
  assert.equal(filmBack({ ...over, transitions: { ...over.transitions!, mode: 'instant' } }).transitions!.mode, 'instant');
});

test('films of other maps are left as they are', () => {
  const { w, engine } = strips([0]), other = defaultShot('no such map', cam, on(0), on(1));
  assert.equal(movingFilm(w, engine, other), other);
  assert.equal(compare(addMs(on(0), 1), justAfter(on(0))), 0);
});

test('how long a film stands, told by hand and given back', () => {
  const { w, engine, spaceId } = strips([0, 730]), film = movingFilm(w, engine, plain(spaceId, 0, 730)), dates = (st: ShotSettings) => { const s = standingFrames(st.standing!, st.fps, st.frames); return st.frames - 1 - (s?.before ?? 0) - (s?.after ?? 0); };
  const slow = standBy(film, 'before', 3);
  assert.equal(slow.standing!.before, 3);
  assert.equal(slow.standing!.auto, 'after', 'the other end stays the software\'s to work out');
  assert.equal(slow.frames, film.frames + 48, 'two seconds longer: the dates keep their pace');
  assert.equal(dates(slow), dates(film));
  assert.ok(Math.abs(seen(w, engine, filmNow(w, engine, slow)).stands! - 3) <= 1.5 / 24);
  const both = standBy(slow, 'after', 0);
  assert.equal(both.standing!.auto, undefined, 'both told by hand');
  assert.equal(filmNow(w, engine, both), both, 'and left alone');
  assert.equal(dates(both), dates(film));
  // Given back one after the other: as it was made.
  const back = filmNow(w, engine, standBy(standBy(both, 'before', null), 'after', null));
  assert.equal(back.standing!.auto, 'both');
  const s = seen(w, engine, back);
  assert.ok(s.stands! >= 1 - 1.5 / 24 && s.rests >= 1 - 1.5 / 24, JSON.stringify(s));
  // No standing at all: the film of its dates.
  const none = standBy(standBy(film, 'before', 0), 'after', 0);
  assert.equal(none.standing, undefined);
  assert.equal(none.frames - 1, dates(film));
  // Told so while nothing changes in it: it stays so when a change is recorded later (one left to the software then stands).
  const still = strips([]), quiet = movingFilm(still.w, still.engine, plain(still.spaceId, 0, 730)), off = standBy(standBy(quiet, 'before', 0), 'after', 0);
  assert.deepEqual([quiet.standing, off.standing, off.frames], [{ before: 0, after: 0, auto: 'both' }, undefined, quiet.frames]);
  still.change(0, 0); still.change(730, 1);
  assert.equal(filmNow(still.w, still.engine, off), off);
  assert.ok(filmNow(still.w, still.engine, quiet).standing!.before >= 1);
});

test('a recorded change too short to be seen in a film is given the film\'s time; a long one keeps its own', () => {
  // A film of 60 years in 8 seconds: a month is a hundredth of a second, ten years are more than one. (Too far apart to be one run.)
  const month: TransitionSpec = { style: 'border', easing: 'smooth', inTurn: true, for: { n: 1, unit: 'month' } }, long: TransitionSpec = { style: 'border', easing: 'smooth', inTurn: true, for: { n: 25, unit: 'year' } };
  const { w, engine, spaceId } = strips([1000, 12500], (k) => (k ? long : month)), film = movingFilm(w, engine, plain(spaceId, 0, 22000, 8));
  const r = new MapRenderer(), layers = visibleLayers(w, film), on2 = new Map<string, number>();
  for (let f = 0; f < film.frames; f++) for (const m of r.movesAt(w, engine, spaceId, layers, timeAt(film, f), transitionOptions(film, f))) on2.set(m.effectId, (on2.get(m.effectId) ?? 0) + 1);
  const [short, tall] = w.all('effect').filter((e) => e.transition).map((e) => (on2.get(e.id) ?? 0) / film.fps);
  assert.ok(short! > 1.4 && short! < 1.8, `the month is shown for the film's second and a half: ${short}`);
  assert.ok(Math.abs(tall! - (25 * 365.25) / 22000 * 8) < 0.15, `twenty-five years by their own dates: ${tall}`);
});

test('land recorded again for its owner on the same day: the first record\'s move is seen', () => {
  const stage: TransitionSpec = { style: 'border', easing: 'smooth', inTurn: true, for: { n: 60, unit: 'day' } };
  for (const [first, second] of [[null, null], [null, stage], [stage, null], [stage, stage]] as const) {
    const { w, engine, spaceId, layerId } = strips([0]), W = w.all('entity')[0]!.id;
    const paint = (x1: number, day: number, how: TransitionSpec | null) => { const ev = cmd.createEvent(w, { name: `d${day}`, start: on(day), end: null }).result, was = new Set(w.all('effect').map((e) => e.id)); cmd.paintTerritory(w, engine, { spaceId, layerId, ring: ring([[4, 0], [x1, 0], [x1, 5], [4, 5]]), value: W, snap: 1e-7, mode: { kind: 'new', eventId: ev }, transition: how } as any); return w.all('effect').filter((e) => !was.has(e.id)).map((e) => e.id); };
    const a = paint(6, 400, first), b = paint(8, 400, second);
    const film = movingFilm(w, engine, plain(spaceId, 300, 700)), r = new MapRenderer(), layers = visibleLayers(w, film), count = new Map<string, number>();
    for (let f = 0; f < film.frames; f++) for (const m of r.movesAt(w, engine, spaceId, layers, timeAt(film, f), transitionOptions(film, f))) count.set(m.effectId, (count.get(m.effectId) ?? 0) + 1);
    for (const id of [...a, ...b]) assert.ok((count.get(id) ?? 0) > 12, `${first ? 'recorded' : 'plain'} under ${second ? 'recorded' : 'plain'}: ${count.get(id) ?? 0} frames`);
    assert.equal(engine.recordedOver(layerId).length > 0, true);
    // On a date of History the recorded one is seen as well.
    if (first) assert.ok(r.movesAt(w, engine, spaceId, layers, on(410)).some((m) => a.includes(m.effectId)), 'on its way on a date');
  }
});

test('what set off before a film begins is done, and waits for no other', () => {
  // The first takes five months; the second, a month later, waits for it; the film begins after both.
  const { w, engine, spaceId, evs, change } = strips([0, 30], (k) => (k ? null : { style: 'border', easing: 'smooth', inTurn: true, later: { n: 5, unit: 'month' } }));
  change(60, 2); void evs;
  const film = movingFilm(w, engine, plain(spaceId, 60, 360)), r = new MapRenderer(), layers = visibleLayers(w, film), plainOne = w.all('effect').filter((e) => e.event_id === evs[1]).map((e) => e.id);
  for (let f = 0; f < film.frames; f += 6) assert.ok(!r.movesAt(w, engine, spaceId, layers, timeAt(film, f), transitionOptions(film, f)).some((m) => plainOne.includes(m.effectId)), `frame ${f}`);
  assert.ok(seen(w, engine, film).rests >= 1 - 1.5 / 24);
  assert.ok(film.frames < 24 * 12, `no long wait at its end: ${film.frames / 24} s`);
});

test('a fast film: who marches with a front stays with it, and nothing on the map turns back; the date keeps the film\'s', () => {
  // (Twelve steps two months apart in a film of twenty years: the borders are shown up to a second and a half behind the dates.)
  const days = Array.from({ length: 12 }, (_, i) => 3600 + 60 * i), { w, engine, spaceId, evs } = strips(days);
  const general = cmd.createEntity(w, { type_id: 'character', name: 'The general' }).result;
  cmd.placeCharacter(w, { spaceId, entity: general, lon: 1, lat: 2.5, mode: { kind: 'change', t: on(100) }, arrive: 'travel' });
  days.forEach((d, k) => cmd.placeCharacter(w, { spaceId, entity: general, lon: 3 + 2 * k, lat: 2.5, mode: { kind: 'change', t: on(d) }, arrive: 'travel' }));
  const steps = evs.map((ev) => w.all('effect').find((f) => f.event_id === ev && f.kind === 'assign')!.id);
  const film = movingFilm(w, engine, plain(spaceId, 0, 7300, 10)), r = new MapRenderer(), layers = visibleLayers(w, film);
  const lonAt = (t: Instant) => engine.charactersAt(spaceId, t).find((c) => c.entity === general)!.lon;
  let last: Instant | null = null, behind = 0, lead = 0, leadByDate = 0;
  for (let f = 0; f < film.frames; f++) {
    const t = timeAt(film, f), o = transitionOptions(film, f), at = r.shownAt(w, engine, spaceId, layers, t, o);
    assert.ok(compare(at, t) <= 0, 'never ahead of the film');
    if (last) assert.ok(compare(at, last) >= 0, `frame ${f}: the map never turns back`);
    last = at;
    behind = Math.max(behind, diffMs(at, t) / 864e5);
    if (f === film.frames - 1) assert.equal(at, t, 'caught up by the last frame');
    const going = r.movesAt(w, engine, spaceId, layers, t, o).map((m) => steps.indexOf(m.effectId)).filter((k) => k >= 0);
    if (!going.length) continue;
    // (How many steps he stands ahead of the last one on its way: none, he is where it goes to.)
    const end = 3 + 2 * Math.max(...going);
    lead = Math.max(lead, (lonAt(at) - end) / 2); leadByDate = Math.max(leadByDate, (lonAt(t) - end) / 2);
  }
  assert.ok(behind > 300, `the borders run behind the dates here (${Math.round(behind)} days)`);
  assert.ok(leadByDate > 4, `by the film's date he would be ${leadByDate.toFixed(1)} steps ahead of his front`);
  assert.ok(lead < 1, `he is with it (${lead.toFixed(2)} steps ahead at most)`);
  // A film made before, and one told to keep to the dates: everything by the film's date.
  for (const st of [{ ...film, standing: undefined, transitions: { ...film.transitions!, inTurn: undefined } }, { ...film, transitions: { ...film.transitions!, fast: 'dates' as const } }] as ShotSettings[]) {
    for (let f = 0; f < st.frames; f += 5) { const t = timeAt(st, f); assert.equal(r.shownAt(w, engine, spaceId, layers, t, transitionOptions(st, f)), t); }
  }
  // An export's pass of one layer alone is told by all the film's layers how far behind it is.
  const marks = cmd.createLayer(w, spaceId, 'Battles', 'point').result, pass = layerPassDefs(w, film).find((d) => d.layerId === marks);
  assert.ok(pass, 'a pass of its own for the layer');
  const { options } = frameSetup(w, film, 100, pass, 480, 270);
  assert.deepEqual(options.layerIds, [marks]);
  assert.deepEqual(options.clockLayers, visibleLayers(w, film));
});

test('a film that shows quick steps on their dates: the last one goes on at their pace, no crawl after the rush (D9013)', () => {
  const { w, engine, spaceId } = strips([0, 3, 6, 9, 12, 15, 18, 21]), film = movingFilm(w, engine, plain(spaceId, -40, 80, 4));
  const last = (fast: 'flow' | 'dates') => {
    const shot = { ...film, transitions: { ...film.transitions!, fast } } as ShotSettings, r = new MapRenderer(), layers = visibleLayers(w, shot);
    let n = 0;
    for (let f = 0; f < shot.frames; f++) if (compare(timeAt(shot, f), on(21)) >= 0 && r.movesAt(w, engine, spaceId, layers, timeAt(shot, f), transitionOptions(shot, f)).length) n++;
    return n / shot.fps;
  };
  const seconds = film.transitions!.seconds;
  assert.ok(last('dates') > 0.25 * seconds && last('dates') < 0.6 * seconds, `on their dates it takes ${last('dates')} s of ${seconds}`);
});

test('in a fast film\'s steady flow: the last of the quick steps goes on at their pace, and a lone change long after them takes its own time (D9026)', () => {
  // (While the borders catch up with the dates after the rush, the lone one seems to come sooner than it does: it is no step of the run for that.)
  const { w, engine, spaceId, evs } = strips([...Array.from({ length: 12 }, (_, i) => 1500 + 60 * i), 5160]), film = movingFilm(w, engine, plain(spaceId, 0, 7300, 10));
  const r = new MapRenderer(), layers = visibleLayers(w, film), seconds = film.transitions!.seconds, on2 = new Map<string, number>();
  for (let f = 0; f < film.frames; f++) for (const m of r.movesAt(w, engine, spaceId, layers, timeAt(film, f), transitionOptions(film, f))) on2.set(m.effectId, (on2.get(m.effectId) ?? 0) + 1 / film.fps);
  const took = evs.map((ev) => on2.get(w.all('effect').find((x) => x.event_id === ev && x.kind === 'assign')!.id) ?? 0);
  assert.ok(took[11] > 0.25 * seconds && took[11] < 0.6 * seconds, `the last of the rush takes ${took[11].toFixed(2)} s of ${seconds} (those before it ${took[10].toFixed(2)})`);
  assert.ok(Math.abs(took[12] - seconds) < 0.1 * seconds, `the lone one ${took[12].toFixed(2)} s of ${seconds}`);
});

test('where each change falls on a film\'s clock is looked for once, and is what it was', () => {
  const { w, engine, spaceId, layerId } = strips([5, 40, 400, 900]);
  const plainFilm = plain(spaceId, 0, 1000, 8), film = movingFilm(w, engine, plainFilm), ts = [...engine.changesOf(layerId).map((a) => a.t), on(-50), on(0), on(1000), on(5000), START];
  for (const s of [film, plainFilm, { ...film, fps: 30 }, { ...film, standing: { before: 3, after: 0 } }, { ...film, frames: 500 }] as ShotSettings[]) {
    // (Twice over: found, then kept; frames in no order; a frame's own object each time, as the interface has it.)
    for (const f of [0, 77.5, 12, s.frames - 1, 0, 77.5]) {
      const o = transitionOptions({ ...s }, f), e = o.earlier(1);
      for (const t of ts) { assert.equal(o.secondsSince(t), screenSecondsSince(s, f, t)); assert.equal(e.secondsSince(t), screenSecondsSince(s, Math.max(0, f - s.fps), t)); }
    }
  }
});

test('films of random histories: every change is seen moving, the borders stand before the first and rest after the last', () => {
  const day0 = (st: ShotSettings, i: number) => fromJSONValue(st.time[i]!.at), dayOf = (t: Instant) => t.day - base.day;
  for (let seed = 1; seed <= 26; seed++) {
    const r = rng(seed * 104729), w = new World(), spaceId = cmd.seedProject(w, 'Lot').result.spaceId, layerId = w.all('layer')[0].id, engine = new Engine(w);
    const ids = ['West', 'Middle', 'East'].map((name) => cmd.createEntity(w, { type_id: 'polity', name }).result);
    const paint = (x0: number, y0: number, x1: number, y1: number, value: string, mode: cmd.EditMode, transition: TransitionSpec | null = null) => cmd.paintTerritory(w, engine, { spaceId, layerId, ring: ring([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), value, snap: 1e-7, mode, transition } as any);
    [[0, 4], [4, 12], [12, 16]].forEach(([a, b], i) => paint(a!, 0, b!, 6, ids[i]!, { kind: 'correct', t: START }));
    const n = r.int(1, 7), list: Array<{ ev: string; d: number; what: string; fx: string[] }> = [];
    for (let k = 0, d = 0; k < n; k++) {
      if (k) d += r.pick([0, 1, 5, 30, 200, 730, 3000]);
      const kind = r.next(), len = r.pick([20, 100, 400]);
      const spec: TransitionSpec | null = kind < 0.55 ? null : kind < 0.68 ? { style: 'border', easing: 'smooth', inTurn: true, for: { n: r.pick([3, 30, 300, 2000]), unit: 'day' } } : kind < 0.75 ? { style: 'border', easing: 'smooth', inTurn: true, later: { n: r.int(1, 14), unit: 'month' } } : kind < 0.8 ? { style: 'fade', easing: 'linear', inTurn: true, for: { n: 60, unit: 'day' } } : kind < 0.85 ? { style: 'advance', easing: 'smooth', for: { n: 100, unit: 'day' } } : { style: 'border', easing: 'smooth', inTurn: true };
      const ev = cmd.createEvent(w, { name: `d${d}`, start: on(d), end: kind >= 0.85 ? on(d + len) : null }).result, was = new Set(w.all('effect').map((e) => e.id));
      if (r.bool(0.1)) cmd.updateEvent(w, ev, { presentation: JSON.stringify({ screen: { seconds: r.pick([0.4, 1, 3, 5]) } }) } as any);
      const c = r.int(0, 5) * 2 + 2, y0 = r.pick([0, 0, 3]);
      paint(c, y0, Math.min(16, c + r.int(1, 2) * 2), y0 === 3 ? 6 : r.pick([3, 6]), r.pick([ids[0]!, ids[0]!, ids[2]!, ids[1]!]), { kind: 'new', eventId: ev }, spec);
      list.push({ ev, d, what: spec ? JSON.stringify(spec) : 'plain', fx: w.all('effect').filter((e) => !was.has(e.id)).map((e) => e.id) });
    }
    if (r.bool(0.25)) setBorderMoves(w, spaceId, { full: true }, 'x');
    const d = list[list.length - 1]!.d, pad = Math.max(30, Math.round(Math.max(1, d) * 0.02)), fps = r.pick([24, 25, 30, 60, 23.976]), from = r.int(-50, d), at = r.pick(list);
    for (const [name, bare] of [
      ['whole history', defaultShot(spaceId, cam, on(-pad), on(d + pad), fps, secondsFor((d + 2 * pad) / 365.2425))],
      ['one event', defaultShot(spaceId, cam, on(at.d), eventsOver(w, engine, spaceId, [at.ev], on(at.d + 30)), fps)],
      ['all events', defaultShot(spaceId, cam, on(0), eventsOver(w, engine, spaceId, list.map((x) => x.ev), on(d + 1)), fps)],
      ['some dates', defaultShot(spaceId, cam, on(from), on(from + r.pick([30, 365, 3000])), fps)],
    ] as Array<[string, ShotSettings]>) {
      const film = movingFilm(w, engine, bare), what = `seed ${seed}, ${name}, ${film.frames} frames at ${fps}: ${list.map((x) => `${x.d} ${x.what}`).join('; ')}`;
      assert.equal(filmNow(w, engine, film), film, `read again it is the same: ${what}`);
      if (!changesIn(w, engine, film)) { assert.equal(film.frames, bare.frames, what); continue; }
      const rend = new MapRenderer(), layers = visibleLayers(w, film), last = film.frames - 1, first = day0(bare, 0), end = day0(bare, 1), on2 = new Map<string, number[]>(), late = new Set<string>();
      for (let f = 0; f <= last; f++) for (const m of rend.movesAt(w, engine, spaceId, layers, timeAt(film, f), transitionOptions(film, f))) { on2.set(m.effectId, [...(on2.get(m.effectId) ?? []), f]); if (m.until && compare(m.until, end) > 0) late.add(m.effectId); }
      const frames = [...on2].filter(([id]) => !late.has(id)).map(([, fs]) => fs);
      assert.ok(!frames.length || last - Math.max(...frames.map((fs) => fs[fs.length - 1]!)) >= fps - 1.5, `rests a second: ${what}`);
      const began = list.some((x) => x.d < dayOf(first) && x.fx.some((id) => { const y = engine.arrivalOf(id, false); return y && compare(y.end, first) >= 0; }));
      assert.ok(began || !frames.length || Math.min(...frames.map((fs) => fs[0]!)) >= fps - 1.5, `stands a second: ${what}`);
      const perDay = (bare.frames - 1) / fps / Math.max(1, dayOf(end) - dayOf(first)), landOf = (id: string) => engine.assignmentsOf(id).flatMap((q) => engine.landOf(spaceId, layerId, q));
      list.forEach((x, i) => { for (const id of x.fx) {
        if (x.d < dayOf(first) || x.d > dayOf(end)) continue;
        // (Not land taken again by a later one within a tenth of a second of the film.)
        const left = new Set(landOf(id));
        for (const y of list.slice(i + 1)) if ((y.d - x.d) * perDay < 0.1) for (const yid of y.fx) for (const face of landOf(yid)) left.delete(face);
        if (left.size) assert.ok((on2.get(id)?.length ?? 0) >= Math.max(3, 0.15 * fps - 1), `the change of day ${x.d} is seen (${on2.get(id)?.length ?? 0} frames): ${what}`);
      } });
    }
  }
});
