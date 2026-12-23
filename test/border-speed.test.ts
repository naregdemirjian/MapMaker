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
import type { MoveClock } from '../src/render-engine/front-moves.ts';
import { easeSetOff, easeArrive, playedThrough, playedTo, playedAt, flowLag, lagAt, type PlayStretch } from '../src/domain/border-moves.ts';
import { setBorderMoves } from '../src/domain/border-switches.ts';
import { store } from '../src/ui/store.ts';
import { borderPlay, playBegins, playGoes } from '../src/ui/border-play.ts';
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

/** Plays a history by lot at speeds chosen by lot, with pauses; tells what jumped at a change of speed or a pause, what went back, and what had not arrived when its next step set off. */
function play(lot: number, how: { lengths?: boolean; full?: boolean }): { turns: number; jumps: string[]; backs: string[]; late: string[] } {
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
    /** How far each change is in the picture of now: as seen (`p`, eased), and by its own count (1: its own time is over; one that waits behind a longer move goes on to `k`). */
    type Far = { p: number; count: number; k: number };
    const look = (): Map<string, Far> => {
      const p = borderPlay(store), out = new Map<string, Far>();
      const got = (renderer as unknown as { bordersAt: (...a: unknown[]) => { tl: Instant; states: Map<number, { assignment: Assignment; transition?: { spec: { easing?: string }; progress: number } }>; changing: number[]; clock: MoveClock } }).bordersAt(w, engine, spaceId, layerId, store.time, w.arrangements.get(spaceId)!, p?.transitions, { eventLooks: new Map(), project: null, own: true, lookOf: () => ({}) });
      for (const a of changes) out.set(a.effectId, compare(a.t, got.tl) > 0 ? { p: 0, count: 0, k: 1 } : { p: 1, count: Infinity, k: 1 });
      const moves = new Map<string, unknown>();
      for (const f of got.changing) {
        const st = got.states.get(f), a = st?.assignment, tr = st?.transition;
        if (!a || !tr) continue;
        const count = got.clock.now ? got.clock.now(a) : got.clock.progressAt(a, got.tl);
        out.set(a.effectId, { p: ease(tr.spec.easing, tr.progress), count, k: tr.progress > 0 ? count / tr.progress : 1 });
        moves.set(a.effectId, { layerId, effectId: a.effectId, progress: tr.progress, line: null, until: got.clock.whenAt?.(a, 1) ?? null, left: 0.5, inTurn: true });
      }
      renderer.lastMoves = [...moves.values()] as typeof renderer.lastMoves;
      return out;
    };
    const out = { turns: 0, jumps: [] as string[], backs: [] as string[], late: [] as string[] };
    let last = look();
    const next = new Map(changes.map((a) => [a.effectId, engine.stepAfter(spaceId, layerId, a)?.effectId]));
    /** The next picture; `turn`: of the same moment, at another speed or just stopped or going on again: nothing may have moved. */
    const picture = (turn?: string) => {
      const cur = look();
      if (turn) out.turns++;
      for (const [id, a] of cur) {
        const b = last.get(id)!, says = `lot ${lot}, ${turn ?? (going ? 'playing' : 'standing')} at ${rate.toFixed(3)}: ${b.p.toFixed(3)} (${b.count.toFixed(3)} of ${b.k.toFixed(3)}) to ${a.p.toFixed(3)} (${a.count.toFixed(3)} of ${a.k.toFixed(3)})`;
        // (One that waits behind a longer move waits for another time at another speed: its front goes on by its own count.)
        const waits = turn === 'another speed' && Math.max(a.k, b.k) > 1 + 1e-6;
        if (a.count < b.count - 1e-6 || (!waits && a.p < b.p - 1e-6)) out.backs.push(says);
        if (turn && (waits ? Number.isFinite(a.count) && a.count - b.count > 2e-3 : Math.abs(a.p - b.p) > 2e-3)) out.jumps.push(says);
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

test('the same where every change takes its full time', () => {
  const got = all(LOTS, { lengths: true, full: true });
  assert.ok(got.turns > 100);
  assert.deepEqual(got.jumps, []); assert.deepEqual(got.backs, []);
});
