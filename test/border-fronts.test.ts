// One country that takes land on several fronts (docs/research/borders/PLAN.md; D9031): a step that goes slower to meet the
// next one of its front does not turn history's order round, an even run stays even whatever goes on elsewhere, the last
// step of a run does not creep, and none is a flash as a fast film catches up with the dates. By the software's own film and Play
// clocks, picture by picture; nothing is drawn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { setBorderMoves } from '../src/domain/border-switches.ts';
import { AT_SPEED, FLOWS_BESIDE, TOO_FAST, lastStepSeconds, playedAt } from '../src/domain/border-moves.ts';
import { gregorian, addMs, instant, type Instant } from '../src/core-time/index.ts';
import { MapRenderer, type ShotTransitionOptions } from '../src/render-engine/map-renderer.ts';
import { defaultShot, timeAt } from '../src/presentation/sequence.ts';
import { transitionOptions } from '../src/presentation/export-driver.ts';
import { movingFilm, secondsFor } from '../src/presentation/film-moves.ts';
import { playClock, PLAY_SECONDS } from '../src/ui/border-play.ts';
import { ring } from './helpers.ts';

const FPS = 24, ONE = 1.5 / FPS, YEAR = 365.2425 * 86_400_000, START = instant(-Infinity, 0);
const D = (s: string): Instant => { const [year, month = 1, day = 1] = s.split('-').map(Number); return gregorian.fromCivil({ year, month, day }); };
/** So many years after 1900: played at a year a second, so many seconds. */
const Y = (years: number): Instant => addMs(D('1900'), Math.round(years * YEAR));
/** A step of a front: its date, and how much land it takes (degrees; 3). */
type Step = Instant | [on: Instant, land: number];

/** Fronts one above the other, all of one country: West holds 0 to 3 at each, East the rest. `one`: all in one event, each on its own date. */
function make(fronts: Step[][], one = false) {
  const w = new World(), spaceId = cmd.seedProject(w, 'Fronts').result.spaceId, layerId = w.all('layer')[0].id, engine = new Engine(w);
  const [west, east] = ['West', 'East'].map((name) => cmd.createEntity(w, { type_id: 'polity', name }).result);
  const paint = (x0: number, x1: number, y: number, value: string, mode: cmd.EditMode) => cmd.paintTerritory(w, engine, { spaceId, layerId, ring: ring([[x0, y], [x1, y], [x1, y + 4], [x0, y + 4]]), value, snap: 1e-7, mode, transition: null });
  fronts.forEach((_, k) => { paint(0, 3, 10 * k - 20, west, { kind: 'correct', t: START }); paint(3, 60, 10 * k - 20, east, { kind: 'correct', t: START }); });
  const all = one ? cmd.createEvent(w, { name: 'The war', start: fronts[0][0] as Instant, end: null }).result : null;
  const ids = fronts.map((steps, k) => {
    let x = 3;
    return steps.map((s) => {
      const [on, land] = Array.isArray(s) ? s : [s, 3], had = new Set(w.all('effect').map((q) => q.id));
      paint(x, (x += land), 10 * k - 20, west, all ? { kind: 'new', eventId: all, at: on } : { kind: 'new', eventId: cmd.createEvent(w, { name: `${k} ${x}`, start: on, end: null }).result });
      return w.all('effect').find((q) => !had.has(q.id))!.id;
    });
  });
  setBorderMoves(w, spaceId, { play: true }, 'The map');
  return { w, engine, spaceId, layerId, ids };
}
type Made = Pick<ReturnType<typeof make>, 'w' | 'engine' | 'spaceId' | 'layerId'>;
interface Shown { from: number; to: number; takes: number }

/** When each change is on its way, in seconds of the film or of Play. */
function shown(g: Made, pictures: Iterable<{ t: Instant; tr: ShotTransitionOptions; x: number }>): (id: string) => Shown {
  const r = new MapRenderer(), on = new Map<string, Shown>();
  for (const { t, tr, x } of pictures) for (const { effectId } of r.movesAt(g.w, g.engine, g.spaceId, [g.layerId], t, tr)) {
    const its = on.get(effectId);
    if (its) { its.to = x; its.takes = x - its.from; } else on.set(effectId, { from: x, to: x, takes: 0 });
  }
  return (id) => on.get(id)!;
}
function* film(g: Made, first: number, last: number) {
  const shot = movingFilm(g.w, g.engine, defaultShot(g.spaceId, { lon: 0, lat: 0, zoom: 3, rotation: 0, projection: 'equirectangular' }, D(`${first}`), D(`${last}`), FPS, secondsFor(last - first)));
  for (let f = 0; f < shot.frames; f++) yield { t: timeAt(shot, f), tr: transitionOptions(shot, f), x: f / FPS };
}
/** Played from 1900 on, a year a second. */
function* play(g: Made, seconds: number) {
  const segs = [{ t: D('1900'), rate: 1 }];
  for (let f = 0; f < seconds * FPS; f++) { const t = playedAt(segs, f / FPS); yield { t, tr: playClock(g.spaceId, t, segs), x: f / FPS }; }
}
const near = (a: number, b: number, says: string, by = ONE) => assert.ok(Math.abs(a - b) <= by, `${says}: ${a.toFixed(2)}, not ${b.toFixed(2)}`);

test('Poland has fallen before the west is half taken, and goes slowly to meet the next step only where its taker does nothing else', () => {
  const EAST = [D('1939-9-1'), D('1941-6-22')], NORTH = [D('1940-4-9')], WEST = [D('1940-5-10')];
  for (const [says, one] of [['in four events', false], ['in one event, each step on its own date', true]] as const) {
    const g = make([EAST, NORTH, WEST], one), at = shown(g, film(g, 1939, 1945)), [poland, soviets] = g.ids[0].map(at), [denmark] = g.ids[1].map(at), [france] = g.ids[2].map(at);
    assert.ok(poland.to < (france.from + france.to) / 2 && poland.to < denmark.to, `${says}: Poland ${poland.from.toFixed(2)} to ${poland.to.toFixed(2)} s, Denmark ${denmark.from.toFixed(2)} to ${denmark.to.toFixed(2)}, France ${france.from.toFixed(2)} to ${france.to.toFixed(2)}`);
    // The last step comes a year and a half after everything else, and takes no longer than a change does.
    for (const its of [poland, denmark, france, soviets]) near(its.takes, 1.5, `${says}, each step takes`);
  }
  const g = make([EAST]), at = shown(g, film(g, 1939, 1945)), [poland, soviets] = g.ids[0].map(at);
  assert.ok(poland.takes > 2.5, `alone, it takes ${poland.takes.toFixed(2)} s`);
  near(poland.to, soviets.from, 'alone, it goes on until the next step sets off');
});

test('steps that come soon after one another keep their even pace, whatever their taker does elsewhere', () => {
  const every = (gap: number, from: number, n = 6) => Array.from({ length: n }, (_, k) => Y(from + gap * k));
  const run = (gap: number, other: number, n = 6) => { const g = make([every(gap, 1, n), every(gap, 1 + other, n)]), at = shown(g, play(g, gap * n + 5)); return g.ids.map((row) => row.map(at)); };
  // Two fronts in turn, two seconds apart: neither stops between two steps (it would for half a second at each).
  for (const front of run(2, 1)) for (let k = 0; k + 1 < front.length; k++) near(front[k].to, front[k + 1].from, `step ${k + 1} goes on until the next`);
  // Three seconds apart, each step is shown by itself.
  for (const front of run(3, 1.4)) for (const its of front) near(its.takes, 1.5, 'by itself');
  // Steps a month apart, some of them just too far apart to go on: once the run goes on evenly, it does not stop at those.
  const months = [31, 28, 31, 30, 31, 30, 31].reduce((l, d) => [...l, l.at(-1)! + (d / 30.4) * 2.08], [1]);
  assert.ok(months.some((x, k) => k > 1 && x - months[k - 1] > FLOWS_BESIDE * PLAY_SECONDS), 'some are');
  const g = make([months.map(Y), months.slice(0, -1).map((x) => Y(x + 1))]), at = shown(g, play(g, 20));
  for (const row of g.ids) { const front = row.map(at); for (let k = 1; k + 1 < front.length; k++) near(front[k].to, front[k + 1].from, `month ${k + 1} goes on until the next`); }
});

test('the last step of a run does not creep: no longer than the step before it, or than a change takes', () => {
  // Little Armenia, then Georgia, three quarters of a second after it.
  assert.equal(lastStepSeconds(1.5, 69, 28 / 0.75, 0.75), 1.5);
  assert.ok(Math.abs(lastStepSeconds(1.5, 69, 28 / 0.75) - 2.16) < 0.02, '(it was two seconds and more)');
  assert.equal(lastStepSeconds(1.5, 1, 30 / 0.75, 0.75), 0.5, 'quicker, as before');
  assert.ok(Math.abs(lastStepSeconds(1.5, 100, 50, 2) - 2 * AT_SPEED) < 1e-9, 'an even run: as long as the step before, and a little for coming to rest');
  const takes = (steps: Step[], other: Step[] = [Y(20)]) => { const g = make([steps, other]), at = shown(g, play(g, 14)); return g.ids[0].map(at).map((s) => s.takes); };
  const [, georgia] = takes([[Y(1), 2], [Y(1.75), 5]]);
  near(georgia, 1.5, 'Georgia');
  const even = takes([Y(1), Y(3), Y(5), Y(7)]);
  for (const s of even.slice(0, 3)) near(s, 2, 'four equal steps two seconds apart');
  near(even[3], 2 * AT_SPEED, 'the last of them');
  // Its taker sets off elsewhere before it is there: little longer than a change takes.
  assert.ok(takes([Y(1), Y(3), Y(5), Y(7)], [Y(7.5)])[3] <= FLOWS_BESIDE * PLAY_SECONDS + ONE);
});

test('border shifts generated for a change are one advance, whatever their taker does elsewhere', () => {
  const g = make([[Y(2)], [Y(2.2), Y(4.8), Y(7.3), Y(9.9)]]), [[change]] = g.ids;
  cmd.generateBorderShifts(g.w, g.engine, { effectId: change, every: { n: 30, unit: 'month' }, until: Y(12), pushBack: 0, roughness: 0.3, seed: 5, snap: 1e-8 });
  const steps = [...cmd.generatedShifts(g.w, change).map((f) => f.id), change], at = shown(g, play(g, 18));
  assert.ok(steps.length >= 4, `${steps.length} steps`);
  for (let k = 0; k + 1 < steps.length; k++) near(at(steps[k]).to, at(steps[k + 1]).from, `shift ${k + 1} goes on until the next`);
});

test('a step with little more time than the eye needs is no flash as a fast film catches up with the dates', () => {
  // Five steps within a quarter of a second, then one of 0.4 seconds, and one more: the borders are still behind the dates.
  const g = make([[1, 1.05, 1.1, 1.15, 1.2, 1.25, 1.65].map(Y)]), at = shown(g, play(g, 12)), each = g.ids[0].map(at).map((s) => s.takes);
  assert.ok(Math.min(...each) > TOO_FAST - ONE, `each is seen: ${each.map((s) => s.toFixed(2)).join(', ')}`);
});
