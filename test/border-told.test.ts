// A length told by hand is kept in every film and at every speed of Play (docs/research/borders/PLAN.md; D9026), whatever
// the same country takes beside it before, inside or after it. Eight countries are taken on 1 January 1940, one by itself,
// the others told to arrive a month to four years later. The software's own film and Play clocks, picture by picture; nothing is drawn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { Engine, type Assignment, type TransitionSpec } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { setBorderMoves } from '../src/domain/border-switches.ts';
import { gregorian, addMs, instant, type Instant } from '../src/core-time/index.ts';
import { MapRenderer, type ShotTransitionOptions } from '../src/render-engine/map-renderer.ts';
import { keptLengths, shareOut, toldSeconds, nameOf } from '../src/render-engine/front-flow.ts';
import { defaultShot, timeAt } from '../src/presentation/sequence.ts';
import { transitionOptions } from '../src/presentation/export-driver.ts';
import { movingFilm, secondsFor } from '../src/presentation/film-moves.ts';
import { playTransitions } from '../src/ui/border-play.ts';
import { ring } from './helpers.ts';

type Unit = 'day' | 'month' | 'year';
const TOLD: Array<[number, Unit] | null> = [null, [1, 'month'], [2, 'month'], [3, 'month'], [6, 'month'], [1, 'year'], [2, 'year'], [4, 'year']];
const D = (year: number, month = 1, day = 1): Instant => gregorian.fromCivil({ year, month, day }), FPS = 24, YEAR_MS = 365.2425 * 86_400_000;

interface How { told?: boolean; before?: boolean; follow?: boolean; keepLengths?: boolean; end: number; /** (D9028) Each of the eight in an event of its own, which takes so many seconds on the screen. */ own?: Array<number | null> }
/** The eight, each in a row of its own, its land between its taker's and a third country's: taken a year before, a month after, or half of it before and half after. */
function make(o: How) {
  const w = new World(), spaceId = cmd.seedProject(w, 'Told').result.spaceId, layerId = w.all('layer')[0].id, engine = new Engine(w), START = instant(-Infinity, 0);
  const paint = (x0: number, x1: number, k: number, value: string, mode: cmd.EditMode, transition: TransitionSpec | null = null) => cmd.paintTerritory(w, engine, { spaceId, layerId, ring: ring([[x0, 7 * k - 28], [x1, 7 * k - 28], [x1, 7 * k - 23], [x0, 7 * k - 23]]), value, snap: 1e-7, mode, transition });
  const [T, A, B] = ['T', 'A', 'B'].map((n) => TOLD.map((_, k) => cmd.createEntity(w, { type_id: 'polity', name: `${n}${k}` }).result));
  TOLD.forEach((_, k) => { paint(0, 3, k, T[k], { kind: 'correct', t: START }); paint(3, 7, k, A[k], { kind: 'correct', t: START }); paint(7, 13, k, B[k], { kind: 'correct', t: START }); });
  const step = (t: Instant, f: (k: number, mode: cmd.EditMode) => void) => { const eventId = cmd.createEvent(w, { name: 'step', start: t, end: null }).result; TOLD.forEach((_, k) => f(k, { kind: 'new', eventId })); };
  // (Nothing is beside the first: what happens elsewhere is not to be seen in it.)
  if (o.before) step(D(1939), (k, mode) => { if (k) paint(7, 10, k, T[k], mode); });
  if (o.own) o.own.forEach((s, k) => { const eventId = cmd.createEvent(w, { name: `own ${k}`, start: D(1940), end: null }).result; paint(3, 7, k, T[k], { kind: 'new', eventId }); if (s) cmd.setEventScreenSeconds(w, eventId, s); });
  else step(D(1940), (k, mode) => { const l = o.told !== false && TOLD[k]; paint(3, 7, k, T[k], mode, l ? { style: 'border', easing: 'smooth', inTurn: true, later: { n: l[0], unit: l[1] } } : null); });
  if (o.follow) step(D(1940, 2), (k, mode) => { if (k) paint(o.before ? 10 : 7, 13, k, T[k], mode); });
  step(D(o.end), (k, mode) => { if (!k) paint(20, 21, k, T[k], mode); });
  setBorderMoves(w, spaceId, { play: true, ...(o.keepLengths === false ? { keepLengths: false } : {}) }, 'The map');
  const arr = w.arrangements.get(spaceId)!, changes = engine.changesOf(layerId) as Assignment[];
  const of = (t: Instant) => T.map((v) => changes.find((a) => a.value === v && a.t.day === t.day));
  return { w, engine, spaceId, layerId, arr, told: of(D(1940)), after: of(D(1940, 2)) };
}
type Made = ReturnType<typeof make>;
/** In which pictures each change is under way: the first and the last (-1: in none). */
function seen(g: Made, pictures: Iterable<{ t: Instant; tr: ShotTransitionOptions }>, of: Array<Assignment | undefined>): Array<[number, number]> {
  const r = new MapRenderer() as unknown as { bordersAt: (...a: unknown[]) => { states: Map<number, { assignment: Assignment | null; transition?: { progress: number } }>; changing: number[] } }, look = { roughness: 0, terrain: 0 };
  const out = of.map((): [number, number] => [-1, -1]);
  let n = 0;
  for (const { t, tr } of pictures) {
    const { states, changing } = r.bordersAt(g.w, g.engine, g.spaceId, g.layerId, t, g.arr, tr, { eventLooks: new Map(), project: null, own: true, lookOf: () => look });
    const on = new Set(changing.filter((f) => (states.get(f)?.transition?.progress ?? 0) > 1e-6).map((f) => nameOf(states.get(f)!.assignment!)));
    of.forEach((a, k) => { if (a && on.has(nameOf(a))) { if (out[k][0] < 0) out[k][0] = n; out[k][1] = n; } });
    n++;
  }
  return out;
}
function* film(g: Made, first: number, end: number, more: object = {}) {
  const plain = movingFilm(g.w, g.engine, defaultShot(g.spaceId, { lon: 5, lat: 0, zoom: 3, rotation: 0, projection: 'equirectangular' }, D(first), D(end), FPS, secondsFor(end - first)));
  const shot = { ...plain, transitions: { ...plain.transitions!, ...more } };
  for (let f = 0; f < shot.frames; f++) yield { t: timeAt(shot, f), tr: transitionOptions(shot, f) };
}
function* play(g: Made, first: number, rate: number, seconds: number) {
  for (let f = 0; f < seconds * FPS; f++) { const t = addMs(D(first), Math.round((f / FPS) * rate * YEAR_MS)); yield { t, tr: playTransitions(g.w, g.spaceId, t, rate, D(first)) }; }
}
const lasts = ([a, b]: [number, number]): number => (b - a + 1) / FPS;

const CASES: Array<Pick<How, 'before' | 'follow'>> = [{}, { before: true }, { follow: true }, { before: true, follow: true }];
const says = (c: Pick<How, 'before' | 'follow'>): string => [c.before && 'a step before', c.follow && 'one after'].filter(Boolean).join(' and ') || 'nothing beside';

/** What is wanted of the eight in some pictures: `year`: the seconds of the screen a year is; `plain`: how long each takes with nothing told. */
function judge(what: string, g: Made, pictures: () => Iterable<{ t: Instant; tr: ShotTransitionOptions }>, year: number, plain: number[]): void {
  const got = seen(g, pictures(), g.told), s = got.map(lasts);
  assert.ok(got.every(([a]) => a >= 0), `${what}: each is seen on its way`);
  // The one that moves by itself, with nothing beside it: a second and a half, whatever goes on elsewhere.
  assert.ok(Math.abs(s[0] - 1.5) < 0.1, `${what}: the automatic one takes ${s[0].toFixed(2)} s`);
  TOLD.forEach((l, k) => {
    if (!l) return;
    // (D9030: half of what was told on top of what it takes with nothing told, where that is more than a change's time: the last step of a run.)
    const years = l[0] / (l[1] === 'month' ? 12 : 1), want = Math.max(years * year, Math.max(1.5, plain[k]) + (years * year) / 2);
    // (A little more where the borders are behind the dates: with nothing told it would then last longer too, until the next step is shown.)
    assert.ok(s[k] > 0.95 * want - 1 / FPS && s[k] < 1.05 * want + 0.2, `${what}: told ${l.join(' ')} takes ${s[k].toFixed(2)} s, wanted ${want.toFixed(2)}`);
    assert.ok(s[k] >= s[k - 1] - 1.5 / FPS, `${what}: told ${l.join(' ')} takes ${s[k].toFixed(2)} s, one told less ${s[k - 1].toFixed(2)}`);
  });
  // What sets off on one day sets off together.
  assert.ok(Math.max(...got.map(([a]) => a)) - Math.min(...got.map(([a]) => a)) <= 1, `${what}: they set off in the pictures ${got.map(([a]) => a).join(' ')}`);
}

for (const end of [1946, 1960, 2010]) test(`films of the years to ${end}: a length told by hand is kept, whatever comes before or after it`, () => {
  for (const c of CASES) {
    const first = c.before ? 1939 : 1940, g = make({ ...c, end }), p = make({ ...c, end, told: false }), year = secondsFor(end - first) / (end - first), plain = (more = {}) => seen(p, film(p, first, end, more), p.told).map(lasts);
    judge(`to ${end}, ${says(c)}`, g, () => film(g, first, end), year, plain());
    if (end === 1960) judge(`to ${end}, ${says(c)}, each exactly on its date`, g, () => film(g, first, end, { fast: 'dates' }), year, plain({ fast: 'dates' }));
  }
});

for (const rate of [1, 5, 25]) test(`Play at ${rate} years a second: a length told by hand is kept, whatever comes before or after it`, () => {
  for (const c of CASES) { const g = make({ ...c, end: 2010 }), p = make({ ...c, end: 2010, told: false }), first = c.before ? 1938 : 1939; judge(`${rate} years a second, ${says(c)}`, g, () => play(g, first, rate, 9), 1 / rate, seen(p, play(p, first, rate, 9), p.told).map(lasts)); }
});

test('what follows on waits for a length told by hand, and arrives after it; with "never cut short" off the length gives way as before', () => {
  const g = make({ follow: true, end: 1960 }), [one, two] = [seen(g, film(g, 1940, 1960), g.told), seen(g, film(g, 1940, 1960), g.after)];
  // (In a film of eight years a second a month is no time: the step after sets off while the longer one is still on its way.)
  for (let k = 2; k < TOLD.length; k++) assert.ok(two[k][1] > one[k][1], `the step after one told ${TOLD[k]!.join(' ')} arrives in picture ${two[k][1]}, that one in ${one[k][1]}`);
  const off = make({ follow: true, keepLengths: false, end: 1960 }), s = seen(off, film(off, 1940, 1960), off.told).map(lasts);
  assert.ok(s.slice(2).every((x) => x < 1.2), `cut short by what follows: ${s.map((x) => x.toFixed(2)).join(' ')}`);
});

test('which told lengths are kept: all of them but a run told step by step; a long crowded row shares the time evenly', () => {
  const at = (d: number): Instant => ({ day: d, ms: 0 }), mk = (id: string, d: number, len: number): Assignment => ({ effectId: id, value: 'V', t: at(d), end: at(d + len), transition: len ? { byHand: true } : null } as unknown as Assignment);
  /** `behind`: how much later than on its date each step is shown. */
  const lengths = (list: Assignment[], behind = 0) => {
    const rows = keptLengths({ told: list.filter((a) => a.transition), seconds: 1.5, secs: (a, b) => (b.day - a.day) / 100, before: (a) => list[list.indexOf(a) - 1] ?? null, after: (a) => list[list.indexOf(a) + 1] ?? null }), late = (t: Instant) => behind * list.findIndex((a) => a.t.day === t.day);
    for (let k = 0; k < 6 && shareOut(rows, 1.5, late); k++);
    return list.map((a) => rows.flat().find((x) => x.name === nameOf(a))?.seconds ?? 0);
  };
  const kept = (list: Assignment[]) => lengths(list).map((x) => (x ? 1 : 0)).join('');
  // One among automatic steps: kept, longer or shorter than its gap to the next.
  assert.equal(kept([mk('a', 0, 0), mk('b', 100, 30), mk('c', 200, 0)]), '010');
  assert.equal(kept([mk('a', 0, 0), mk('b', 100, 300), mk('c', 200, 0)]), '010');
  // Each step of a run told to arrive when the next one sets off, the last as long as they: the run as told.
  assert.equal(kept([mk('a', 0, 20), mk('b', 20, 20), mk('c', 40, 20), mk('d', 60, 20)]), '0000');
  // The last of them told much longer: that one is.
  assert.equal(kept([mk('a', 0, 20), mk('b', 20, 20), mk('c', 40, 200)]), '001');
  // Several longer than their gaps, one after the other: each its whole length.
  const row = (n: number) => Array.from({ length: n }, (_, i) => mk(`s${i}`, i * 20, 30));
  for (const n of [2, 3, 6]) assert.ok(lengths(row(n), 0.3).every((x) => x === toldSeconds(1.5, 0.3)), `${n}: ${lengths(row(n), 0.3)}`);
  // Very many: all the same share of it, the smaller the less the borders fall behind the dates, never less than on them.
  const [many, dates] = [lengths(row(20), 0.08), lengths(row(20))];
  assert.ok(many.every((x) => Math.abs(x - many[0]) < 1e-9 && x > 0.8 && x < 1.65), String(many)); assert.ok(dates.every((x) => x >= 0.3 && x < many[0]), String(dates));
  // After a rest the next one has its whole length again.
  assert.equal(lengths([...row(20), mk('late', 1900, 30)])[20], toldSeconds(1.5, 0.3));
  assert.equal(toldSeconds(1.5, 1), 2); assert.equal(toldSeconds(1.5, 5), 5);
});

// (D9028) An event's own time on the screen (D92) was cut by the next step of another event, or lost to the pace of the step before it.
test("an event's own time on the screen is kept, whatever the steps of other events do before or after it", () => {
  const own = [null, 0.5, 1, 2, 3, 4, 6, 8];
  const same = (what: string, g: Made, pictures: Iterable<{ t: Instant; tr: ShotTransitionOptions }>) => {
    const got = seen(g, pictures, g.told), s = got.map(lasts);
    own.forEach((want, k) => assert.ok(Math.abs(s[k] - (want ?? 1.5)) < 1.5 / FPS, `${what}: told ${want ?? 'nothing'} it takes ${s[k].toFixed(2)} s`));
    assert.ok(Math.max(...got.map(([a]) => a)) - Math.min(...got.map(([a]) => a)) <= 1, `${what}: they set off in the pictures ${got.map(([a]) => a).join(' ')}`);
  };
  for (const c of CASES) for (const end of [1946, 1960]) { const g = make({ ...c, end, own }); same(`a film to ${end}, ${says(c)}`, g, film(g, c.before ? 1939 : 1940, end)); }
  for (const c of CASES) { const g = make({ ...c, end: 1960, own }); same(`Play, a year a second, ${says(c)}`, g, play(g, c.before ? 1938 : 1939, 1, 14)); }
  // What follows on waits at its border, and arrives after it, not long after.
  const g = make({ follow: true, end: 1960, own }), a = seen(g, film(g, 1940, 1960), g.told), b = seen(g, film(g, 1940, 1960), g.after);
  own.forEach((want, k) => { if (k) assert.ok(b[k][1] > a[k][1] && (b[k][1] - a[k][1]) / FPS < 1.6, `told ${want}: the next arrives ${((b[k][1] - a[k][1]) / FPS).toFixed(2)} s after it`); });
  // Where "a length I set is never cut short" is off, this may be cut too, as before.
  const cut = make({ follow: true, end: 1960, own, keepLengths: false }), c = seen(cut, film(cut, 1940, 1960), cut.told).map(lasts);
  assert.ok(c[7] < 1, `cut short where told so: ${c[7].toFixed(2)} s`);
});
