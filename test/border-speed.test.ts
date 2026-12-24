// History played at one speed and then at another, stopped for a moment and played on (docs/research/borders/PLAN.md; D9022):
// a border under way goes on from where it is, one that has arrived stays, and what sets off later starts from its beginning.
// The real clock of Play (ui/border-play.ts) is driven here picture by picture over histories by lot, without drawing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { Engine, type Assignment, type TransitionSpec } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { gregorian, addMs, instant, compare, type Instant } from '../src/core-time/index.ts';
import { MapRenderer } from '../src/render-engine/map-renderer.ts';
import { easeOf, type MoveClock } from '../src/render-engine/front-moves.ts';
import { levelAt } from '../src/render-engine/front-field.ts';
import { underOf } from '../src/render-engine/front-layers.ts';
import { nameOf } from '../src/render-engine/front-flow.ts';
import { lonLatToVec } from '../src/geo-kernel/vec.ts';
import { easeSetOff, easeArrive, playedThrough, playedTo, playedAt, flowLag, lagAt, type PlayStretch } from '../src/domain/border-moves.ts';
import { setBorderMoves } from '../src/domain/border-switches.ts';
import { store } from '../src/ui/store.ts';
import { borderPlay, borderPlayRuns, playAtEnd, playBegins, playClock, playGoes } from '../src/ui/border-play.ts';
import { ring } from './helpers.ts';

const DAY = 86_400_000, YEAR = 365.2425;
const base = gregorian.fromCivil({ year: 1900, month: 1, day: 1 }), plus = (days: number): Instant => addMs(base, Math.round(days * DAY));

test('a move keeps the pace it set off with whatever speed is chosen on its way, and has arrived when the next one sets off', () => {
  const one: PlayStretch[] = [{ t: base, rate: 1 }], next = plus(1 + YEAR), t = plus(1);
  const far = (segs: PlayStretch[], at: Instant, extra = 0) => playedThrough(segs, 1.5, t, next, at, extra).progress;
  // A year a second, the next step a year later: a second for all of it.
  assert.ok(Math.abs(far(one, plus(1 + YEAR / 2)) - 0.5) < 1e-6);
  // Slowed down to a month a second when half of it is done: the rest at the same pace, not nine seconds more, and it never turns back.
  const slower = [...one, { t: plus(1 + YEAR / 2), rate: 1 / 12 }];
  assert.ok(Math.abs(far(slower, plus(1 + YEAR / 2)) - 0.5) < 1e-6);
  assert.ok(Math.abs(far(slower, plus(1 + YEAR / 2 + YEAR / 12 / 4)) - 0.75) < 1e-6);
  assert.ok(Math.abs(playedThrough(slower, 1.5, t, next, null).seconds - 1) < 1e-6, 'and what it takes in all');
  // From a month a second to a year a second: a second and a half by itself, quicker once the next one comes sooner.
  const faster: PlayStretch[] = [{ t: base, rate: 1 / 12 }, { t: plus(1 + YEAR / 12 / 2), rate: 1 }];
  assert.ok(Math.abs(far(faster, plus(1 + YEAR / 12 / 2)) - 1 / 3) < 1e-6);
  assert.ok(Math.abs(far(faster, next) - 1) < 1e-9, 'there as the next one sets off');
  // Stopped for a second on its way: it goes on while the date stands; what sets off later has not begun before.
  const paused = [...one, { t: plus(1 + YEAR / 4), rate: 1, stood: 0.5 }];
  assert.ok(Math.abs(far(one, plus(1 + YEAR / 4), 0.5) - 0.75) < 1e-6);
  assert.ok(Math.abs(far(paused, plus(1 + YEAR / 2)) - 1) < 1e-6);
  assert.equal(playedThrough(paused, 1.5, next, null, next).progress, 0);
  // The clock and its dates agree, a pause among them.
  for (const s of [0.1, 0.3, 0.9, 1.4]) { const d = playedAt(paused, s), back = playedTo(paused, d); assert.ok(Math.abs(back - s) < 1e-6 || (compare(d, plus(1 + YEAR / 4)) === 0 && s >= back && s <= back + 0.5), `${s}: ${back}`); }
});

test('a fast flow goes on from as far behind as it was', () => {
  const steps = Array.from({ length: 20 }, (_, i) => ({ at: 10 + i * 0.1, len: 0.1 }));
  // Slowed down 0.4 s behind: no quick steps any more; it catches up steadily.
  const calm = flowLag([], 1.5, undefined, { at: 10.6, lag: 0.4 });
  assert.ok(Math.abs(lagAt(calm, 11) - 0.4) < 1e-9);
  assert.equal(lagAt(calm, 12), 0);
  // Quick steps go on: from there, never further behind than it may be, and the borders shown never go back.
  const on = flowLag(steps, 1.5, undefined, { at: 10.6, lag: 0.4 });
  assert.ok(Math.abs(lagAt(on, 11) - 0.4) < 1e-9);
  let shown = -Infinity;
  for (let x = 11; x < 16; x += 0.01) { const l = lagAt(on, x); assert.ok(l <= 1.5 + 1e-9 && x - l >= shown - 1e-9); shown = x - l; }
  // On its dates at that moment: from there too, whatever came before.
  assert.equal(lagAt(flowLag(steps, 1.5, undefined, { at: 11, lag: 0 }), 11), 0);
});

// ---- the real Play over histories by lot

const ease = (k: string | undefined, p: number): number => { const x = Math.min(1, Math.max(0, p)); return k === 'smooth' ? x * x * (3 - 2 * x) : k === 'in' ? x * x : k === 'out' ? 1 - (1 - x) ** 2 : k === 'setOff' ? easeSetOff(x) : k === 'arrive' ? easeArrive(x) : x; };
const RATES = [1 / 52, 1 / 12, 0.25, 1, 2, 5, 10];

/** How far each change is in the picture of now: as seen (`p`, eased), and by its own count (1: its own time is over; one that waits behind a longer move goes on to `k`). */
type Far = { p: number; count: number; k: number };
/** The pictures of the store's map as Play goes, one at each call; the renderer keeps what was on its way in it, as when it draws. */
function pictures(w: World, engine: Engine, spaceId: string, layerId: string, renderer: MapRenderer): () => Map<string, Far> {
  const changes = engine.changesOf(layerId) as Assignment[];
  return () => {
    const p = borderPlay(store), out = new Map<string, Far>();
    const got = (renderer as unknown as { bordersAt: (...a: unknown[]) => { tl: Instant; states: Map<number, { assignment: Assignment; transition?: { spec: { easing?: string }; progress: number } }>; changing: number[]; clock: MoveClock } }).bordersAt(w, engine, spaceId, layerId, store.time, w.arrangements.get(spaceId)!, p?.transitions, { eventLooks: new Map(), project: null, own: true, lookOf: () => ({}) });
    for (const a of changes) out.set(a.effectId, compare(a.t, got.tl) > 0 ? { p: 0, count: 0, k: 1 } : { p: 1, count: Infinity, k: 1 });
    const moves = new Map<string, unknown>();
    for (const f of got.changing) {
      const st = got.states.get(f), a = st?.assignment, tr = st?.transition;
      if (!a || !tr) continue;
      const count = got.clock.now ? got.clock.now(a) : got.clock.progressAt(a, got.tl);
      out.set(a.effectId, { p: ease(tr.spec.easing, tr.progress), count, k: tr.progress > 0 ? count / tr.progress : 1 });
      const until = got.clock.whenAt?.(a, 1) ?? null, k = tr.progress > 0 ? count / tr.progress : 1;
      moves.set(a.effectId, { layerId, effectId: a.effectId, progress: tr.progress, line: null, until, left: until ? 0 : (1 - tr.progress) * k * got.clock.lengthOf(a) + (got.clock.waitLeft?.(a)?.left ?? 0), inTurn: true, ...(got.clock.own?.has(nameOf(a)) ? { own: true } : {}) });
    }
    renderer.lastMoves = [...moves.values()] as typeof renderer.lastMoves;
    return out;
  };
}

/** Plays a history by lot at speeds chosen by lot, with pauses; tells what jumped at a change of speed or a pause, what went back, and what had not arrived when its next step set off. */
function play(lot: number, how: { lengths?: boolean; full?: boolean; /** (D9030) Some events with seconds of their own on the screen. */ own?: boolean }): { turns: number; jumps: string[]; backs: string[]; late: string[] } {
  let seed = lot * 7919, now = 1000;
  const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const w = new World(), spaceId = cmd.seedProject(w, 'Speed').result.spaceId, layerId = w.all('layer')[0].id, engine = new Engine(w), START = instant(-Infinity, 0);
  const [W, M, E, N] = ['West', 'Middle', 'East', 'North'].map((name) => cmd.createEntity(w, { type_id: 'polity', name }).result);
  const paint = (x0: number, x1: number, y0: number, y1: number, value: string, mode: cmd.EditMode, transition: TransitionSpec | null = null) => cmd.paintTerritory(w, engine, { spaceId, layerId, ring: ring([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), value, snap: 1e-7, mode, transition });
  for (const [a, b, y] of [[W, M, 0], [E, N, 10]] as const) { paint(0, 2, y, y + 5, a, { kind: 'correct', t: START }); paint(2, 30, y, y + 5, b, { kind: 'correct', t: START }); }
  if (how.full) setBorderMoves(w, spaceId, { play: true, full: true }, 'The map');
  // Two advances side by side: steps weeks, months or years apart, some with a length of their own.
  const scale = [20, 80, 300, 900][Math.floor(r() * 4)];
  let end = 0;
  for (const [y, value] of [[0, W], [10, E]] as const) {
    let d = 30 + r() * scale;
    for (let k = 0, n = 3 + Math.floor(r() * 9); k < n; k++) {
      const ev = cmd.createEvent(w, { name: `step ${k}`, start: { day: base.day + Math.round(d), ms: 0 }, end: null }).result;
      paint(2 + 2 * k, 4 + 2 * k, y, y + 5, value, { kind: 'new', eventId: ev }, how.lengths && r() < 0.25 ? { style: 'border', easing: 'smooth', inTurn: true, for: { n: Math.max(5, Math.round(r() * scale)), unit: 'day' } } : null);
      if (how.own && r() < 0.3) cmd.setEventScreenSeconds(w, ev, [0.5, 1, 2, 4][Math.floor(r() * 4)]);
      d += (0.2 + r()) * scale * (r() < 0.15 ? 5 : 1);
    }
    end = Math.max(end, d + 200);
  }
  const renderer = new MapRenderer(), s = store as unknown as Record<string, unknown>, changes = engine.changesOf(layerId) as Assignment[];
  const was = { now: performance.now, raf: (globalThis as Record<string, unknown>).requestAnimationFrame };
  performance.now = () => now;
  (globalThis as Record<string, unknown>).requestAnimationFrame = () => 1;
  try {
    let rate = RATES[Math.floor(r() * RATES.length)], day = 0, going = true;
    const set = (on: boolean) => { going = on; s.historyPlay = { on, yearsPerSecond: rate, loop: false }; };
    const date = (): Instant => { const t = plus(day); return rate >= 1 / 12 ? instant(Math.round(t.day + t.ms / DAY)) : t; };
    Object.assign(s, { world: w, engine, spaceId, renderer, mode: 'world' });
    set(true); store.time = date(); playBegins(store.time);
    const look = pictures(w, engine, spaceId, layerId, renderer);
    const out = { turns: 0, jumps: [] as string[], backs: [] as string[], late: [] as string[] };
    let last = look();
    const next = new Map(changes.map((a) => [a.effectId, engine.stepAfter(spaceId, layerId, a)?.effectId]));
    /** The next picture; `turn`: of the same moment, at another speed or just stopped or going on again: nothing may have moved. */
    const picture = (turn?: string) => {
      const cur = look();
      if (turn) out.turns++;
      for (const [id, a] of cur) {
        const b = last.get(id)!, says = `lot ${lot}, ${turn ?? (going ? 'playing' : 'standing')} at ${rate.toFixed(3)}: ${b.p.toFixed(3)} (${b.count.toFixed(3)} of ${b.k.toFixed(3)}) to ${a.p.toFixed(3)} (${a.count.toFixed(3)} of ${a.k.toFixed(3)})`;
        // (D9030: one that waits behind a longer move too, though it waits for another time at another speed.)
        if (a.count < b.count - 1e-6 || a.p < b.p - 1e-6) out.backs.push(says);
        if (turn && Math.abs(a.p - b.p) > 2e-3) out.jumps.push(says);
        const n = next.get(id);
        if (n && a.p < 1 - 1e-6 && cur.get(n)!.p > 1e-3) out.late.push(says);
      }
      last = cur;
    };
    for (let k = 0; day < end && k < 4000; k++) {
      now += 1000 / 60;
      if (!going) { picture(); if (r() < 0.02) { set(true); playBegins(store.time); picture('played on'); } continue; }
      const lotNow = r();
      if (lotNow < 0.012) { rate = RATES[Math.floor(r() * RATES.length)]; set(true); picture('another speed'); }
      else if (lotNow < 0.02) { set(false); picture('stopped'); continue; }
      day += (rate * YEAR) / 60;
      const t = date();
      if (compare(t, store.time) >= 0) { playGoes(t); store.time = t; }
      picture();
    }
    return out;
  } finally { performance.now = was.now; (globalThis as Record<string, unknown>).requestAnimationFrame = was.raf; }
}

const all = (lots: number[], how: Parameters<typeof play>[1]) => {
  const got = lots.map((l) => play(l, how));
  return { turns: got.reduce((n, g) => n + g.turns, 0), jumps: got.flatMap((g) => g.jumps), backs: got.flatMap((g) => g.backs), late: got.flatMap((g) => g.late) };
};
const LOTS = Array.from({ length: 32 }, (_, i) => i + 1);

test('another speed chosen, or a pause, while borders move: nothing jumps, nothing goes back, each step has arrived when the next sets off', () => {
  const got = all(LOTS, {});
  assert.ok(got.turns > 100, `${got.turns} changes of speed and pauses`);
  assert.deepEqual(got.jumps, []); assert.deepEqual(got.backs, []); assert.deepEqual(got.late, []);
});

test('the same with changes that have lengths of their own', () => {
  const got = all(LOTS, { lengths: true });
  assert.ok(got.turns > 100);
  assert.deepEqual(got.jumps, []); assert.deepEqual(got.backs, []);
});

test('the same with events that have seconds of their own, and what waits for them', () => {
  const got = all(LOTS, { lengths: true, own: true });
  assert.ok(got.turns > 100);
  assert.deepEqual(got.jumps, []); assert.deepEqual(got.backs, []);
});

test('the same where every change takes its full time', () => {
  const got = all(LOTS, { lengths: true, full: true });
  assert.ok(got.turns > 100);
  assert.deepEqual(got.jumps, []); assert.deepEqual(got.backs, []);
});

/** (D9030) West takes three strips two months apart, each in an event with so many seconds of its own (`span`: and a length of its own in days), Play at a year a second. Stopped by hand after so many seconds, or at the end of the history: how long each is seen on its way, and in what order. */
function finishes(o: { own: number; span?: number; stop: number | 'end' | 'loop' }): { took: number[]; order: boolean; rests: number[]; back: boolean; /** The player went off before the last had arrived. */ early: boolean; after: number } {
  const w = new World(), spaceId = cmd.seedProject(w, 'Row').result.spaceId, layerId = w.all('layer')[0].id, engine = new Engine(w), START = instant(-Infinity, 0), s = store as unknown as Record<string, unknown>;
  const [W, M] = ['West', 'Middle'].map((name) => cmd.createEntity(w, { type_id: 'polity', name }).result);
  const paint = (x0: number, x1: number, value: string, mode: cmd.EditMode, transition: TransitionSpec | null = null) => cmd.paintTerritory(w, engine, { spaceId, layerId, ring: ring([[x0, 0], [x1, 0], [x1, 5], [x0, 5]]), value, snap: 1e-7, mode, transition });
  paint(0, 2, W, { kind: 'correct', t: START }); paint(2, 12, M, { kind: 'correct', t: START });
  const ids = [0, 1, 2].map((k) => {
    const ev = cmd.createEvent(w, { name: `step ${k}`, start: plus(100 + 60 * k), end: null }).result;
    paint(2 + 3 * k, 5 + 3 * k, W, { kind: 'new', eventId: ev }, o.span ? { style: 'border', easing: 'smooth', inTurn: true, for: { n: o.span, unit: 'day' } } : null);
    cmd.setEventScreenSeconds(w, ev, o.own);
    return w.all('effect').at(-1)!.id;
  });
  setBorderMoves(w, spaceId, { play: true }, 'The map');
  const renderer = new MapRenderer(), was = { now: performance.now, raf: (globalThis as Record<string, unknown>).requestAnimationFrame };
  let now = 1000, back = false, day = 0, stopped = false, n = 0;
  performance.now = () => now;
  (globalThis as Record<string, unknown>).requestAnimationFrame = () => 1;
  try {
    Object.assign(s, { world: w, engine, spaceId, renderer, mode: 'world', time: plus(0), historyPlay: { on: true, yearsPerSecond: 1, loop: o.stop === 'loop' } });
    playBegins(store.time);
    const look = pictures(w, engine, spaceId, layerId, renderer), seen = ids.map(() => [-1, -1]), last = ids.map(() => 0);
    const picture = (): Map<string, Far> => { const cur = look(); ids.forEach((id, k) => { const { p } = cur.get(id)!; if (p < last[k] - 1e-6) back = true; last[k] = p; if (p > 1e-6 && p < 1 - 1e-9) { if (seen[k][0] < 0) seen[k][0] = n; seen[k][1] = n; } }); n++; return cur; };
    picture();
    const END = 230;
    while (!stopped) {
      now += 1000 / 24; day = Math.min(END, day + YEAR / 24);
      const t = plus(Math.round(day));
      playGoes(t); store.time = t;
      picture();
      stopped = o.stop === 'end' || o.stop === 'loop' ? day === END : n / 24 >= o.stop;
    }
    // (As the player does: at the last date it stays on until the last event has had its turn, D9030.)
    let on = o.stop === 'end' || o.stop === 'loop', early = false, cur: Map<string, Far>, went = 1;
    const off = (): void => { on = false; s.historyPlay = { on: false, yearsPerSecond: 1, loop: false }; };
    if (!on) off();
    cur = picture();
    for (; went < 240 * 24; went++) {
      now += 1000 / 24;
      if (on && !playAtEnd(store.time, o.stop === 'loop')) { early = ids.some((id) => cur.get(id)!.p < 1); if (o.stop === 'loop') break; off(); }
      cur = picture();
      if (!on && !borderPlayRuns()) break;
    }
    return { took: seen.map(([a, b]) => (a < 0 ? 0 : (b - a + 1) / 24)), order: seen.every(([a], k) => !k || seen[k - 1][0] < 0 || a < 0 || a > seen[k - 1][1]), rests: ids.map((id) => cur.get(id)!.p), back, early, after: went / 24 };
  } finally { performance.now = was.now; (globalThis as Record<string, unknown>).requestAnimationFrame = was.raf; s.historyPlay = { on: false, yearsPerSecond: 1, loop: false }; }
}

test('stopped by hand, at the end of the history or before a loop turns: events with seconds of their own still have them whole, one after the other', () => {
  for (const [what, o] of Object.entries({ 'stopped in the first': { own: 4, stop: 0.7 }, 'at the end': { own: 4, stop: 'end' }, 'a loop': { own: 4, stop: 'loop' }, 'more than a minute of them': { own: 25, stop: 'end' }, 'a length in dates besides': { own: 2, span: 300, stop: 0.7 } } as const)) {
    const got = finishes(o), all = `${what}: ${got.took.map((x) => x.toFixed(2)).join(', ')} s`;
    got.took.forEach((x, k) => assert.ok(o.stop === 0.7 && k > 1 ? x === 0 || Math.abs(x - o.own) < 0.15 : Math.abs(x - o.own) < 0.15, all));
    assert.ok(got.order && !got.back, `${all}: one after the other, and nothing goes back`);
    assert.ok(!got.early, `${what}: Play is not over before the last has arrived`);
    got.took.forEach((x, k) => assert.equal(got.rests[k], x ? 1 : 0, `${what}: the map stays as Play left it`));
  }
});

test('as a quick run of steps begins, another change of the days after it is not there for one picture before it has set off (D9030)', () => {
  // (The run is shown a little behind its dates: in the first thousandth of a second of that the picture took the date itself, and what was told by the clock not to have set off yet was shown as done.)
  for (const gap of [1, 2, 4]) {
    const w = new World(), spaceId = cmd.seedProject(w, 'Begins').result.spaceId, layerId = w.all('layer')[0].id, engine = new Engine(w), START = instant(-Infinity, 0);
    const [W, M, E, N] = ['West', 'Middle', 'East', 'North'].map((name) => cmd.createEntity(w, { type_id: 'polity', name }).result);
    const paint = (x0: number, x1: number, y: number, value: string, mode: cmd.EditMode) => cmd.paintTerritory(w, engine, { spaceId, layerId, ring: ring([[x0, y], [x1, y], [x1, y + 5], [x0, y + 5]]), value, snap: 1e-7, mode, transition: null });
    for (const [a, b, y] of [[W, M, 0], [E, N, 10]] as const) { paint(0, 2, y, a, { kind: 'correct', t: START }); paint(2, 30, y, b, { kind: 'correct', t: START }); }
    const on = (day: number, x: number, y: number, value: string) => paint(x, x + 2, y, value, { kind: 'new', eventId: cmd.createEvent(w, { name: `day ${day}`, start: plus(day), end: null }).result });
    for (let k = 0; k < 8; k++) on(100 + 70 * k, 2 + 2 * k, 0, W);
    on(100 + gap, 2, 10, E);
    const changes = engine.changesOf(layerId) as Assignment[], arr = w.arrangements.get(spaceId)!, by = { eventLooks: new Map(), project: null, own: true, lookOf: () => ({}) };
    for (const rate of [0.5, 1, 2, 5]) {
      const r = new MapRenderer() as unknown as { bordersAt: (...a: unknown[]) => { tl: Instant; states: Map<number, { assignment: Assignment; transition?: { progress: number } }>; changing: number[] } }, last = new Map<string, number>();
      for (let day = 96; day < 140; day++) {
        const { tl, states, changing } = r.bordersAt(w, engine, spaceId, layerId, plus(day), arr, playClock(spaceId, plus(day), [{ t: plus(0), rate }]), by), far = new Map(changes.map((a) => [a.effectId, compare(a.t, tl) > 0 ? 0 : 1]));
        for (const f of changing) { const st = states.get(f); if (st?.transition) far.set(st.assignment.effectId, st.transition.progress); }
        for (const a of changes) { const p = far.get(a.effectId)!; assert.ok(p >= (last.get(a.effectId) ?? 0) - 1e-9 && (compare(a.t, plus(day)) !== 0 || p < 0.01), `${gap} days after, ${rate} years a second, day ${day}: ${last.get(a.effectId)} to ${p}`); last.set(a.effectId, p); }
      }
    }
  }
});

// ---- (D9024) paused, the map stays as it is

/** Left is taken in 60 days, Right (another country's land, or the same country's) on the same day as one plain change; `own`: Left has a border of its own with the land of who takes them. */
function beside(o: { leftFirst: boolean; oneLand: boolean; own: boolean }) {
  const w = new World(), spaceId = cmd.seedProject(w, 'Beside').result.spaceId, layerId = w.all('layer')[0].id, engine = new Engine(w), START = instant(-Infinity, 0);
  const [S, L, R] = ['South', 'Left', 'Right'].map((name) => cmd.createEntity(w, { type_id: 'polity', name }).result);
  const paint = ([x0, y0, x1, y1]: number[], value: string, mode: cmd.EditMode, transition: TransitionSpec | null = null) => cmd.paintTerritory(w, engine, { spaceId, layerId, ring: ring([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), value, snap: 1e-7, mode, transition });
  const left = [0, 0, 6, 6], right = [6, 0, 12, 6];
  paint([o.own ? 0 : 6, -2, 12, 0], S, { kind: 'correct', t: START });
  paint(left, L, { kind: 'correct', t: START });
  paint(right, o.oneLand ? L : R, { kind: 'correct', t: START });
  const ev = cmd.createEvent(w, { name: 'South strikes', start: base, end: null }).result;
  const both = [() => paint(left, S, { kind: 'new', eventId: ev, at: base }, { style: 'border', easing: 'smooth', inTurn: true, for: { n: 60, unit: 'day' } }), () => paint(right, S, { kind: 'new', eventId: ev, at: base })];
  for (const f of o.leftFirst ? both : both.reverse()) f();
  // (Something later, so that the history goes on.)
  const later = cmd.createEvent(w, { name: 'Later', start: plus(400), end: null }).result;
  paint([20, 0, 21, 1], S, { kind: 'new', eventId: later, at: plus(400) });
  const renderer = new MapRenderer(), R2 = renderer as any, arr = w.arrangements.get(spaceId)!, look = { roughness: 0, terrain: 0 }, lookOf = () => look; // eslint-disable-line @typescript-eslint/no-explicit-any
  const places: Array<{ x: number; y: number; f: number; left: boolean }> = [];
  for (let y = 0.25; y < 6; y += 0.5) for (let x = 0.25; x < 12; x += 0.5) places.push({ x, y, f: arr.locate(lonLatToVec(x, y)), left: x < 6 });
  /** Whose each place is in a picture of the date with this clock ('S': South's), and what is on its way in it. */
  const look1 = (t: Instant, transitions: unknown): string => {
    const { states, changing, clock } = R2.bordersAt(w, engine, spaceId, layerId, t, arr, transitions, { eventLooks: new Map(), project: null, own: true, lookOf }) as { states: Map<number, any>; changing: number[]; clock: MoveClock }, env = R2.moveEnv(arr, engine, spaceId, layerId, clock, lookOf); // eslint-disable-line @typescript-eslint/no-explicit-any
    const moves = new Map<string, unknown>();
    for (const f of changing) {
      const st = states.get(f), a = st?.assignment as Assignment | undefined, tr = st?.transition;
      if (!a || !tr) continue;
      const count = clock.now ? clock.now(a) : clock.progressAt(a, t), until = clock.whenAt?.(a, 1) ?? null;
      moves.set(a.effectId, { layerId, effectId: a.effectId, progress: tr.progress, line: null, until, left: until ? 0 : Math.max(0, 1 - count) * clock.lengthOf(a), inTurn: true });
    }
    renderer.lastMoves = [...moves.values()] as typeof renderer.lastMoves;
    return places.map(({ x, y, f }) => {
      const st = states.get(f);
      let v = st?.value ?? null;
      if (st?.transition) {
        const list = [{ a: st.assignment as Assignment, spec: st.transition.spec, progress: st.transition.progress, from: st.transition.from, move: env.moves.moveAt(st.assignment, f, true)?.id }, ...(underOf(st) ?? [])];
        v = list[list.length - 1].from;
        for (const l of list) { const fd = R2.moveField(arr, env, env.moves.byMoveId(l.move), l.a, l.spec, look, 72, 0), lv = easeOf(l.spec.easing, l.progress); if (fd && lv > 0 && levelAt(fd, x, y) <= lv) { v = l.a.value; break; } }
      }
      return v === S ? 'S' : '.';
    }).join('');
  };
  return { w, engine, spaceId, renderer, places, look: look1 };
}

test('paused at any moment with a longer move beside one taken at once on the same day: no front changes its shape, and the date set by hand shows the same (D9024)', () => {
  const s = store as unknown as Record<string, unknown>, was = { now: performance.now, raf: (globalThis as Record<string, unknown>).requestAnimationFrame };
  let now = 5000;
  performance.now = () => now;
  (globalThis as Record<string, unknown>).requestAnimationFrame = () => 1;
  try {
    for (const own of [true, false]) for (const oneLand of [false, true]) for (const leftFirst of [true, false]) {
      const g = beside({ own, oneLand, leftFirst }), what = `${own ? 'a border of its own' : 'none of its own'}, ${oneLand ? 'one country' : 'two countries'}, ${leftFirst ? 'the longer' : 'the other'} recorded first`;
      for (const [rate, stops] of [[7 / YEAR, [2, 6, 12, 20, 30, 45, 57]], [1 / 12, [5, 20, 40]]] as Array<[number, number[]]>) for (const stop of stops) {
        let day = -3;
        const set = (on: boolean) => { s.historyPlay = { on, yearsPerSecond: rate, loop: false }; };
        const picture = () => { const p = borderPlay(store); return g.look(store.time, p?.transitions); };
        Object.assign(s, { world: g.w, engine: g.engine, spaceId: g.spaceId, renderer: g.renderer, mode: 'world' });
        set(true); store.time = plus(day); playBegins(store.time); picture();
        while (day < stop) { now += 1000 / 30; day += (rate * YEAR) / 30; const t = plus(day); playGoes(t); store.time = t; picture(); }
        const says = `${what}, ${rate > 0.05 ? 'a month' : 'a week'} a second, paused on day ${stop}`;
        set(false);
        // For eight seconds: what goes by the seconds arrives, nothing goes back, and then it rests. (It jumped 0.3 s after the pause, and at a month a second 6 s after it.)
        let last = picture();
        for (let after = 0; after < 8; ) {
          now += after < 2 ? 50 : 150; after += after < 2 ? 0.05 : 0.15;
          const cur = picture();
          for (let i = 0; i < cur.length; i++) {
            assert.ok(!(last[i] === 'S' && cur[i] !== 'S'), `${says}: ${g.places[i].x}, ${g.places[i].y} goes back after ${after.toFixed(2)} s`);
            // (At a week a second the longer one goes by its dates: the date stands, and so does it.)
            assert.ok(cur[i] === last[i] || (after < 2 && !(g.places[i].left && rate < 0.05)), `${says}: ${g.places[i].x}, ${g.places[i].y} turns after ${after.toFixed(2)} s`);
          }
          last = cur;
        }
        // The same date set by hand: the record's picture, the same but right at the front (a tenth, where all of the longer one takes two seconds and its neighbour one and a half).
        const byHand = g.look(store.time, undefined), other = [...byHand].filter((c, i) => c !== last[i]).length;
        assert.ok(other <= (rate < 0.05 ? 0.02 : 0.1) * last.length, `${says}: ${other} of ${last.length} places are another's with the date set by hand`);
        // And played on from there: nothing goes back.
        set(true); playBegins(store.time);
        for (let k = 0; k < 20; k++) { const cur = picture(); for (let i = 0; i < cur.length; i++) assert.ok(!(last[i] === 'S' && cur[i] !== 'S'), `${says}, played on: ${g.places[i].x}, ${g.places[i].y} goes back`); last = cur; now += 1000 / 30; day += (rate * YEAR) / 30; const t = plus(day); playGoes(t); store.time = t; }
      }
    }
  } finally { performance.now = was.now; (globalThis as Record<string, unknown>).requestAnimationFrame = was.raf; s.historyPlay = { on: false, yearsPerSecond: 1, loop: false }; }
});

test('a paused picture at rest ends when the date is set, the history changed or the project left; it asks for no more pictures (D9024)', () => {
  const s = store as unknown as Record<string, unknown>, was = { now: performance.now, raf: (globalThis as Record<string, unknown>).requestAnimationFrame };
  let now = 9000, next: (() => void) | null = null;
  performance.now = () => now;
  (globalThis as Record<string, unknown>).requestAnimationFrame = (f: () => void) => { next = f; return 1; };
  try {
    const g = beside({ own: true, oneLand: false, leftFirst: true });
    const rested = () => {
      Object.assign(s, { world: g.w, engine: g.engine, spaceId: g.spaceId, renderer: g.renderer, mode: 'world' });
      let day = -1; const rate = 7 / YEAR, set = (on: boolean) => { s.historyPlay = { on, yearsPerSecond: rate, loop: false }; };
      const picture = () => { const f = next; next = null; f?.(); const p = borderPlay(store); g.look(store.time, p?.transitions); return p; };
      set(true); store.time = plus(day); playBegins(store.time); picture();
      while (day < 30) { now += 1000 / 30; day += (rate * YEAR) / 30; const t = plus(day); playGoes(t); store.time = t; picture(); }
      set(false);
      for (let k = 0; k < 60; k++) { now += 50; picture(); }
      const p = picture();
      assert.ok(p?.rests && !borderPlayRuns(), 'it rests, and Play\'s clock does not run');
      assert.equal(next, null, 'and it asks for no more pictures');
      return { picture, set, at: p.seconds };
    };
    const a = rested();
    for (let k = 0; k < 5; k++) { now += 5000; const p = a.picture(); assert.ok(p?.rests); assert.equal(p.seconds, a.at, 'the same picture for as long as nothing is touched'); }
    store.time = plus(31); assert.equal(a.picture(), null, 'another date'); store.time = plus(30); assert.equal(a.picture(), null, 'and that one again: as recorded');
    const b = rested();
    cmd.setEntityColor(g.w, g.w.all('entity')[0].id, '#336699');
    assert.ok(b.picture()?.rests, 'another colour changes no border');
    const later = cmd.createEvent(g.w, { name: 'Much later', start: plus(500), end: null }).result;
    cmd.paintTerritory(g.w, g.engine, { spaceId: g.spaceId, layerId: g.w.all('layer')[0].id, ring: ring([[22, 0], [23, 0], [23, 1], [22, 1]]), value: g.w.all('entity')[0].id, snap: 1e-7, mode: { kind: 'new', eventId: later, at: plus(500) }, transition: null });
    assert.equal(b.picture(), null, 'the history changed');
    const c = rested();
    s.mode = 'present'; assert.equal(borderPlay(store), null); s.mode = 'world'; assert.equal(c.picture(), null, 'Presentation looked at in between');
  } finally { performance.now = was.now; (globalThis as Record<string, unknown>).requestAnimationFrame = was.raf; s.historyPlay = { on: false, yearsPerSecond: 1, loop: false }; }
});
