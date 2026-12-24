// An event's own time on the screen is shown whole, whatever comes soon after it (docs/research/borders/PLAN.md; D9030): the next such event beside it
// waits until it is over, and so does every later change of the same land. The software's own film and Play clocks, picture by picture; nothing is drawn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { Engine, type TransitionSpec } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { setBorderMoves } from '../src/domain/border-switches.ts';
import { playedAt, type PlayStretch } from '../src/domain/border-moves.ts';
import { gregorian, compare, instant, type Instant } from '../src/core-time/index.ts';
import { MapRenderer, type ShotTransitionOptions } from '../src/render-engine/map-renderer.ts';
import { underOf } from '../src/render-engine/front-layers.ts';
import { defaultShot, timeAt } from '../src/presentation/sequence.ts';
import { transitionOptions } from '../src/presentation/export-driver.ts';
import { movingFilm, secondsFor } from '../src/presentation/film-moves.ts';
import { playClock } from '../src/ui/border-play.ts';
import { makeView } from '../src/render-engine/camera.ts';
import { ring } from './helpers.ts';
import { namesSeen, type Seen } from './names-seen.ts';

const FPS = 24, START = instant(-Infinity, 0);
const D = (s: string): Instant => { const [year, month = 1, day = 1] = s.split('-').map(Number); return gregorian.fromCivil({ year, month, day }); };
/** `own`: its event's own seconds; `later`: told to arrive so many days after its date; `after`: the step of its lane that it waits for, null: none, it sets off on its date. */
interface Step { on: string; to: string; land: [number, number]; own?: number; later?: number; after?: number | null }
interface Picture { t: Instant; tr: ShotTransitionOptions; x: number }

/** Lanes one above the other: T holds 0 to 3, then come A, B, C, E and F, each four degrees long. */
function make(lanes: Step[][], switches: object = {}) {
  const w = new World(), spaceId = cmd.seedProject(w, 'Waits').result.spaceId, layerId = w.all('layer')[0].id, engine = new Engine(w);
  const steps = lanes.map((lane, k) => {
    const y = 4.5 * k - 30, id = new Map([...'TABCEF'].map((c) => [c, cmd.createEntity(w, { type_id: 'polity', name: `${c}${k}` }).result]));
    const paint = ([a, b]: [number, number], to: string, mode: cmd.EditMode, transition: TransitionSpec | null = null) => cmd.paintTerritory(w, engine, { spaceId, layerId, ring: ring([[a, y], [b, y], [b, y + 3], [a, y + 3]]), value: id.get(to)!, snap: 1e-7, mode, transition });
    [...'TABCEF'].forEach((c, i) => paint([i ? 4 * i - 1 : 0, 4 * i + 3], c, { kind: 'correct', t: START }));
    return lane.map((s) => {
      const eventId = cmd.createEvent(w, { name: s.on, start: D(s.on), end: null }).result, had = new Set(w.all('effect').map((q) => q.id));
      paint(s.land, s.to, { kind: 'new', eventId }, s.later ? { style: 'border', easing: 'smooth', inTurn: true, later: { n: s.later, unit: 'day' } } : null);
      if (s.own) cmd.setEventScreenSeconds(w, eventId, s.own);
      return w.all('effect').find((q) => !had.has(q.id))!.id;
    });
  });
  setBorderMoves(w, spaceId, { play: true, ...switches }, 'The map');
  return { w, engine, spaceId, layerId, arr: w.arrangements.get(spaceId)!, steps };
}
type Made = ReturnType<typeof make>;

function* film(g: Made, first: number, last: number): Generator<Picture> {
  const shot = movingFilm(g.w, g.engine, defaultShot(g.spaceId, { lon: 0, lat: 0, zoom: 3, rotation: 0, projection: 'equirectangular' }, D(`${first}`), D(`${last}`), FPS, secondsFor(last - first)));
  for (let f = 0; f < shot.frames; f++) yield { t: timeAt(shot, f), tr: transitionOptions(shot, f), x: f / FPS };
}
/** Play from 1939 on; `turn`: after so many seconds stopped for a while, or played on at another speed, or both. */
function* play(g: Made, rate: number, seconds: number, turn?: { at: number; rate?: number; stop?: number }): Generator<Picture> {
  let segs: PlayStretch[] = [{ t: D('1939'), rate }], x = 0;
  const one = (extra = 0): Picture => { const t = playedAt(segs, x); return { t, tr: playClock(g.spaceId, t, segs, extra), x: x + extra }; };
  for (; !turn || x < turn.at; x += 1 / FPS) { if (x >= seconds) return; yield one(); }
  const t = playedAt(segs, x), stop = turn.stop ?? 0;
  for (let q = 0; q < stop * FPS; q++) yield one(q / FPS);
  segs = [...segs, { t, rate: turn.rate ?? rate, ...(stop ? { stood: stop } : {}) }];
  for (x += stop; x < seconds; x += 1 / FPS) yield one();
}
/** In which pictures each change is under way, on top or beneath another: how far it has come, picture by picture. */
function run(g: Made, pictures: Iterable<Picture>) {
  const r = new MapRenderer() as unknown as { bordersAt: (...a: unknown[]) => { states: Map<number, { assignment: { effectId: string } | null; transition?: { progress: number } }>; changing: number[] }; lastMoveNotes: Array<{ effectId: string; note: string; by?: string }> }, look = { roughness: 0, terrain: 0 };
  const of = new Map<string, Array<{ n: number; p: number }>>(), at: Picture[] = [], notes = new Set<string>(), covered = new Map<string, number>();
  for (const pic of pictures) {
    const n = at.push(pic) - 1, { states, changing } = r.bordersAt(g.w, g.engine, g.spaceId, g.layerId, pic.t, g.arr, pic.tr, { eventLooks: new Map(), project: null, own: true, lookOf: () => look });
    const put = (id: string, p: number) => { let l = of.get(id); if (!l) of.set(id, (l = [])); if (l.at(-1)?.n !== n) l.push({ n, p }); };
    for (const f of changing) {
      const st = states.get(f);
      if (!st?.transition) continue;
      put(st.assignment!.effectId, st.transition.progress);
      let over = st.transition.progress > 1e-6;
      for (const u of underOf(st as never) ?? []) { put(u.a.effectId, u.progress); if (over && u.progress < 1 && !covered.has(u.a.effectId)) covered.set(u.a.effectId, n); over ||= u.progress > 1e-6; }
    }
    for (const x of r.lastMoveNotes) if (x.note === 'until over') notes.add(`${x.effectId} ${x.by}`);
    r.lastMoveNotes.length = 0;
  }
  return { at, notes, covered, one: (id: string) => { const all = of.get(id) ?? [], on = all.filter(({ p }) => p > 1e-6 && p < 1); return { all, from: on.length ? at[on[0].n].x : NaN, to: on.length ? at[on.at(-1)!.n].x + 1 / FPS : NaN, first: on[0]?.n ?? -1, last: all.at(-1)?.n ?? -1 }; } };
}

const LANES: Record<string, Step[]> = {
  'nothing told, by itself': [{ on: '1940', to: 'T', land: [3, 7], after: null }],
  'a row of two': [{ on: '1940-1-1', to: 'T', land: [3, 7], own: 4, after: null }, { on: '1940-3-1', to: 'T', land: [7, 11], own: 4, after: 0 }],
  'a row of three': [{ on: '1940-1-1', to: 'T', land: [3, 7], own: 4, after: null }, { on: '1940-3-1', to: 'T', land: [7, 11], own: 4, after: 0 }, { on: '1940-5-1', to: 'T', land: [11, 15], own: 4, after: 1 }],
  'a row of five': [{ on: '1940-1-1', to: 'T', land: [3, 7], own: 2, after: null }, { on: '1940-2-1', to: 'T', land: [7, 11], own: 3, after: 0 }, { on: '1940-3-1', to: 'T', land: [11, 15], own: 1, after: 1 }, { on: '1940-4-1', to: 'T', land: [15, 19], own: 4, after: 2 }, { on: '1940-5-1', to: 'T', land: [19, 23], own: 2, after: 3 }],
  'a long one, then a short one': [{ on: '1940-1-1', to: 'T', land: [3, 7], own: 6, after: null }, { on: '1940-3-1', to: 'T', land: [7, 11], own: 1, after: 0 }],
  'then one told nothing (it waits at the border)': [{ on: '1940-1-1', to: 'T', land: [3, 7], own: 4, after: null }, { on: '1940-3-1', to: 'T', land: [7, 11] }],
  'set free after four months': [{ on: '1939-9-1', to: 'T', land: [3, 7], own: 5, after: null }, { on: '1940-1-1', to: 'A', land: [3, 7], after: 0 }],
  'set free after 2.75 years': [{ on: '1939-9-1', to: 'T', land: [3, 7], own: 5, after: null }, { on: '1942-6-1', to: 'A', land: [3, 7] }],
  'set free in an event of 2 s': [{ on: '1939-9-1', to: 'T', land: [3, 7], own: 5, after: null }, { on: '1940-1-1', to: 'A', land: [3, 7], own: 2, after: 0 }],
  'taken on by a third': [{ on: '1939-9-1', to: 'T', land: [3, 7], own: 5, after: null }, { on: '1940-1-1', to: 'B', land: [3, 7], after: 0 }],
  'a part of it taken on by a third': [{ on: '1939-9-1', to: 'T', land: [3, 7], own: 5, after: null }, { on: '1940-1-1', to: 'B', land: [5, 7], after: 0 }],
  'a part of it taken back': [{ on: '1939-9-1', to: 'T', land: [3, 11], own: 5, after: null }, { on: '1940-1-1', to: 'B', land: [7, 11], after: 0 }],
  'to and fro': [{ on: '1939-9-1', to: 'T', land: [3, 7], own: 5, after: null }, { on: '1940-1-1', to: 'A', land: [3, 7], after: 0 }, { on: '1940-3-1', to: 'T', land: [3, 7], after: 1 }, { on: '1940-5-1', to: 'A', land: [3, 7], after: 2 }],
  'set free, and it goes on from there': [{ on: '1939-9-1', to: 'T', land: [3, 7], own: 5, after: null }, { on: '1940-1-1', to: 'A', land: [3, 7], after: 0 }, { on: '1940-3-1', to: 'A', land: [7, 11] }],
};
const NAMES = Object.keys(LANES), made = make(Object.values(LANES));

/** Nothing jumps, nothing turns back, all is over in the last picture, each event has its own seconds, and what waits sets off when that one has arrived. `calm`: neither the speed nor the date stood still under way. */
function judge(says: string, pictures: Iterable<Picture>, calm = true): void {
  const { at, one } = run(made, pictures);
  NAMES.forEach((name, k) => {
    const its = made.steps[k].map(one);
    LANES[name].forEach((s, i) => {
      const { all, from, to, first, last } = its[i], len = to - from, what = `${says}, ${name}, ${s.on}`;
      assert.ok(first >= 0, `${what}: seen on its way`);
      assert.ok(last < at.length - 1, `${what}: over in the last picture`);
      for (let q = 1; q < all.length; q++) {
        const [a, b] = [all[q - 1], all[q]], more = (at[b.n].x - at[a.n].x) / len;
        assert.ok(b.p >= a.p - 1e-6, `${what}: turned back, ${a.p.toFixed(3)} to ${b.p.toFixed(3)}`);
        assert.ok(b.p - a.p < 2 * more + 0.02, `${what}: jumped at ${at[b.n].x.toFixed(2)} s, ${a.p.toFixed(3)} to ${b.p.toFixed(3)}`);
      }
      if (s.own) assert.ok(len > 0.95 * s.own - 1 / FPS && len < s.own + 0.15, `${what}: ${len.toFixed(2)} s of its ${s.own}`);
      if (s.after != null) assert.ok(Math.abs(from - its[s.after].to) < 0.15, `${what}: sets off at ${from.toFixed(2)} s, the one it waits for has arrived at ${its[s.after].to.toFixed(2)}`);
      // (Nothing elsewhere waits: on its date, in its usual time.)
      if (s.after === null && calm) assert.ok(first <= 1 || compare(at[first - 2].t, D(s.on)) <= 0, `${what}: sets off on its date`);
      if (k === 0 && calm) assert.ok(Math.abs(len - 1.5) < 0.1, `${what}: ${len.toFixed(2)} s`);
    });
  });
}
for (const end of [1946, 1960, 2010]) test(`films to ${end}: each event has its own seconds whole, and what follows on waits for it`, () => judge(`to ${end}`, film(made, 1939, end)));
for (const rate of [1, 5]) test(`Play at ${rate} ${rate > 1 ? 'years' : 'year'} a second: the same`, () => judge(`${rate} a second`, play(made, rate, 26)));
test('Play at another speed under way, stopped for a while, and both: the same', () => {
  judge('1, then 5', play(made, 1, 26, { at: 2.2, rate: 5 }), false); judge('5, then 1', play(made, 5, 26, { at: 1, rate: 1 }), false);
  judge('stopped for 2 s', play(made, 1, 28, { at: 2.2, stop: 2 }), false); judge('5, stopped, then 1', play(made, 5, 28, { at: 0.5, stop: 1.5, rate: 1 }), false);
});

test('what has waited then takes its usual time: what it takes where the event has no seconds of its own', () => {
  const names = ['set free after four months', 'a part of it taken on by a third', 'to and fro', 'set free, and it goes on from there'], lanes = names.map((n) => LANES[n]);
  const told = make(lanes), plain = make(lanes.map((lane) => lane.map((s) => ({ ...s, own: undefined }))));
  const ways: Array<[string, (g: Made) => Iterable<Picture>]> = [...[1946, 1960, 2010].map((end): [string, (g: Made) => Iterable<Picture>] => [`to ${end}`, (g) => film(g, 1939, end)]), ...[1, 5].map((rate): [string, (g: Made) => Iterable<Picture>] => [`${rate} a second`, (g) => play(g, rate, 16)])];
  for (const [says, way] of ways) {
    const a = run(told, way(told)), b = run(plain, way(plain)), took = (r: typeof a, id: string): number => { const x = r.one(id); return x.to - x.from; };
    lanes.forEach((lane, k) => lane.forEach((s, i) => {
      if (s.after == null || s.own) return;
      const now = took(a, told.steps[k][i]), usual = took(b, plain.steps[k][i]);
      assert.ok(now > 0.95 * usual - 1.5 / FPS && now < Math.max(0.75, usual) + 1.5 / FPS, `${says}, ${names[k]}, ${s.on}: ${now.toFixed(2)} s, by itself ${usual.toFixed(2)}`);
    }));
  }
});

test('what waits says so, and for whom; a length told in dates, and a map where told lengths may be cut short, stay as they were', () => {
  const g = make([LANES['a row of two'], LANES['set free after four months']]), got = run(g, film(g, 1939, 1960));
  assert.deepEqual([...got.notes].sort(), g.steps.map(([a, b]) => `${b} ${a}`).sort());
  // Told to arrive 300 days later, set free after 120: that goes over it as soon as it has come as far as by the dates (D9026), two fifths of its way.
  const dated = make([[{ on: '1939-9-1', to: 'T', land: [3, 7], later: 300 }, { on: '1939-12-30', to: 'A', land: [3, 7] }]]), a = run(dated, play(dated, 1, 8)), [one, two] = dated.steps[0].map(a.one);
  assert.ok(Math.abs(two.from - (one.from + 0.4 * (one.to - one.from))) < 0.1 && !a.notes.size, `sets off at ${two.from.toFixed(2)} s, the one before is on its way from ${one.from.toFixed(2)} to ${one.to.toFixed(2)}`);
  // "A length I set is never cut short" off: the next step cuts it, and nothing waits.
  const off = make([LANES['a row of two'], LANES['set free after four months']], { keepLengths: false }), b = run(off, play(off, 1, 16));
  assert.equal(b.notes.size, 0);
  assert.ok(b.one(off.steps[0][0]).to - b.one(off.steps[0][0]).from < 1, 'cut short by the next one');
});

test('a long row of steps, each told longer than until the next: they share the time, and the last is there soon after its date', () => {
  const first = D('1940').day, day = (n: number): string => { const c = gregorian.toCivil({ day: first + n, ms: 0 }); return `${c.year}-${c.month}-${c.day}`; };
  for (const [n, gap, later, most] of [[5, 60, 120, 3.6], [10, 40, 120, 4.7], [15, 20, 60, 2.6]]) {
    const row: Step[] = Array.from({ length: n }, (_, k) => ({ on: day(gap * k), to: 'T', land: [3 + (20 / n) * k, 3 + (20 / n) * (k + 1)], later })), g = make([row]);
    for (const [says, pictures] of [['a film to 1946', film(g, 1939, 1946)], ['a film to 1960', film(g, 1939, 1960)], ['Play at 1', play(g, 1, 14)], ['Play at 5', play(g, 5, 12)]] as const) {
      const { at, one } = run(g, pictures), its = g.steps[0].map(one), after = its.at(-1)!.to - at.find((p) => compare(p.t, D(row[n - 1].on)) >= 0)!.x, took = its.map((x) => x.to - x.from);
      assert.ok(after < most, `${n} steps, ${says}: the last is there ${after.toFixed(2)} s after its date`);
      assert.ok(Math.max(...took.slice(0, 5)) < 1.15 * Math.min(...took.slice(0, 5)) + 1.5 / FPS && Math.min(...took) > 0.4, `${n} steps, ${says}: ${took.map((x) => x.toFixed(2)).join(' ')}`);
    }
  }
});

test('an event of four seconds in the middle of such a row: the steps before it go as evenly as without it, those after it are seen too, the last is no slower', () => {
  const first = D('1940').day, day = (n: number): string => { const c = gregorian.toCivil({ day: first + n, ms: 0 }); return `${c.year}-${c.month}-${c.day}`; };
  const g = make([Array.from({ length: 10 }, (_, k): Step => ({ on: day(40 * k), to: 'T', land: [3 + 2 * k, 5 + 2 * k], ...(k === 5 ? { own: 4 } : { later: 120 }) }))]);
  for (const [says, pictures] of [['a film to 1960', film(g, 1939, 1960)], ['Play at 1', play(g, 1, 14)], ['Play at 5', play(g, 5, 14)]] as const) {
    const { one } = run(g, pictures), took = g.steps[0].map(one).map((x) => x.to - x.from), what = `${says}: ${took.map((x) => x.toFixed(2)).join(' ')}`, before = took.slice(0, 5);
    assert.ok(Math.min(...before) > 0.9 && Math.max(...before) < 1.15 * Math.min(...before) + 1.5 / FPS, what);
    assert.ok(Math.abs(took[5] - 4) < 1.5 / FPS, what);
  }
  // (Those after it set off on their dates and wait at the border: their front passes one after the other once the event is over.)
  const { one } = run(g, play(g, 1, 14)), there = g.steps[0].map(one).map((x) => x.to), each = [6, 7, 8, 9].map((k) => there[k] - there[k - 1]);
  assert.ok(Math.min(...each) > 0.28 && Math.max(...each) < 1.5 * Math.min(...each) + 1 / FPS, each.map((x) => x.toFixed(2)).join(' '));
});

test('a film stands until the last of a long row has arrived; one far too long is shown pressed together, evenly', () => {
  const row = (n: number, own: number): Step[] => Array.from({ length: n }, (_, k) => ({ on: `${1940 + Math.floor(k / 12)}-${1 + (k % 12)}-1`, to: 'T', land: [3 + (20 / n) * k, 3 + (20 / n) * (k + 1)] as [number, number], own }));
  const lengths = (n: number, own: number) => { const g = make([row(n, own)]), { at, one } = run(g, film(g, 1939, 1950)); return { seconds: at.length / FPS, all: g.steps[0].map(one).map(({ from, to, last }) => { assert.ok(last < at.length - 1, 'over in the last picture'); return to - from; }) }; };
  const { seconds, all } = lengths(10, 5);
  assert.ok(all.every((x) => x > 4.7 && x < 5.15), all.map((x) => x.toFixed(2)).join(' ')); assert.ok(seconds > 50 && seconds < 54, `${seconds.toFixed(1)} s`);
  const long = lengths(12, 60).all;
  assert.ok(Math.max(...long) - Math.min(...long) < 0.2 && long[0] > 30 && long[0] < 60, long.map((x) => x.toFixed(2)).join(' '));
});

// ---- by lot (the parent session's check, D9030, in short)

const NX = 8, NY = 5;
interface Change { block: number; to: string; later?: number; near: boolean }
interface Event { day: number; own?: number; changes: Change[] }
/** Whose a block is at first: three empires at the edges of a board of small countries. */
const home = (b: number): string => { const x = b % NX, y = Math.floor(b / NX); return x === 0 ? 'E0' : x === NX - 1 ? 'E1' : y === 0 && x > 2 && x < 5 ? 'E2' : `c${b}`; };
/** The empires take the countries and set them free again, by lot: some borders told to take longer, some events with seconds of their own. */
function byLot(lot: number, how: { told: number; own: number; free: number }): Event[] {
  let seed = (lot * 7919 + 17) >>> 0;
  const r = (): number => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const holds = Array.from({ length: NX * NY }, (_, b) => home(b)), beside = (b: number): number[] => [b % NX ? b - 1 : -1, b % NX < NX - 1 ? b + 1 : -1, b - NX, b + NX].filter((q) => q >= 0 && q < NX * NY);
  const scale = [15, 60, 200, 700][Math.floor(r() * 4)], out: Event[] = [];
  let day = 200;
  for (let k = 0, n = 4 + Math.floor(r() * 7); k < n; k++) {
    const was = [...holds], e: Event = { day, changes: [] }, own = r() < how.own ? [0.5, 1, 2, 4, 6][Math.floor(r() * 5)] : 0;
    const take = (block: number, to: string): void => { e.changes.push({ block, to, near: beside(block).some((q) => was[q] === to) }); holds[block] = to; };
    const taken = holds.map((h, b) => (h !== home(b) ? b : -1)).filter((b) => b >= 0);
    if (taken.length && r() < how.free) for (const b of taken.sort(() => r() - 0.5).slice(0, 1 + Math.floor(r() * 2))) take(b, home(b));
    else {
      const E = `E${Math.floor(r() * 3)}`;
      for (let i = 0, much = 1 + Math.floor(r() * 4); i < much; i++) {
        const can = holds.map((h, b) => (h !== E && (!h.startsWith('E') || r() < 0.15) && beside(b).some((q) => holds[q] === E) ? b : -1)).filter((b) => b >= 0);
        if (!can.length) break;
        take(can[Math.floor(r() * can.length)], E);
      }
    }
    if (!e.changes.length) continue;
    if (own) e.own = own; else for (const c of e.changes) if (r() < how.told) c.later = Math.max(5, Math.round((0.1 + 2.5 * r() * r()) * scale));
    out.push(e); day += (0.05 + 1.2 * r()) * scale * (r() < 0.12 ? 6 : 1);
  }
  return out;
}
const on = (day: number): Instant => ({ day: D('1900').day + Math.round(day), ms: 0 });
/** The history on a board, and each change's id. */
function board(events: Event[]): Made {
  const w = new World(), spaceId = cmd.seedProject(w, 'Lots').result.spaceId, layerId = w.all('layer')[0].id, engine = new Engine(w), ids = new Map<string, string>();
  const paint = (b: number, name: string, mode: cmd.EditMode, transition: TransitionSpec | null = null): void => {
    if (!ids.has(name)) ids.set(name, cmd.createEntity(w, { type_id: 'polity', name }).result);
    const x = (b % NX) * 4 - 16, y = Math.floor(b / NX) * 4 - 10;
    cmd.paintTerritory(w, engine, { spaceId, layerId, ring: ring([[x, y], [x + 4, y], [x + 4, y + 4], [x, y + 4]]), value: ids.get(name)!, snap: 1e-7, mode, transition });
  };
  for (let b = 0; b < NX * NY; b++) paint(b, home(b), { kind: 'correct', t: START });
  const steps = events.map((e) => {
    const eventId = cmd.createEvent(w, { name: `${e.day}`, start: on(e.day), end: null }).result;
    const its = e.changes.map((c) => { const had = new Set(w.all('effect').map((q) => q.id)); paint(c.block, c.to, { kind: 'new', eventId }, c.later ? { style: 'border', easing: 'smooth', inTurn: true, later: { n: c.later, unit: 'day' } } : null); return w.all('effect').find((q) => !had.has(q.id))!.id; });
    if (e.own) cmd.setEventScreenSeconds(w, eventId, e.own);
    return its;
  });
  setBorderMoves(w, spaceId, { play: true }, 'The map');
  return { w, engine, spaceId, layerId, arr: w.arrangements.get(spaceId)!, steps };
}
/** Its film, or Play at one year a second, over all of it. */
const filmOf = function* (g: Made, events: Event[]): Generator<Picture> {
  const [a, b] = [events[0].day, events.at(-1)!.day], shot = movingFilm(g.w, g.engine, defaultShot(g.spaceId, { lon: 0, lat: 0, zoom: 3, rotation: 0, projection: 'equirectangular' }, on(a - 5), on(b + 5), FPS, secondsFor(Math.max(1, (b - a) / 365.2425 + 0.1))));
  for (let f = 0; f < shot.frames; f++) yield { t: timeAt(shot, f), tr: transitionOptions(shot, f), x: f / FPS };
}, playOf = function* (g: Made, events: Event[]): Generator<Picture> {
  const segs: PlayStretch[] = [{ t: on(events[0].day - 20), rate: 1 }], n = Math.min(1500, ((events.at(-1)!.day - events[0].day + 20) / 365.2425 + 25) * FPS);
  for (let f = 0; f < n; f++) { const t = playedAt(segs, f / FPS); yield { t, tr: playClock(g.spaceId, t, segs), x: f / FPS }; }
};

test('by lot: an event with seconds of its own gives them to each of its borders, whatever goes on around it', () => {
  let asked = 0;
  for (const lot of [3, 8, 14, 42]) for (const [way, of] of [['film', filmOf], ['Play', playOf]] as const) {
    const events = byLot(lot, { told: 0, own: 0.4, free: 0.25 }), g = board(events), { at, one, covered } = run(g, of(g, events));
    events.forEach((e, i) => e.changes.forEach((c, k) => {
      const { first, last, from, to } = one(g.steps[i][k]), says = `lot ${lot}, ${way}, day ${e.day.toFixed(0)}, block ${c.block} to ${c.to}`;
      assert.ok(first >= 0 && last < at.length, `${says}: seen on its way`);
      if (!e.own) return;
      const till = Math.min(to, at[covered.get(g.steps[i][k]) ?? -1]?.x ?? Infinity);
      asked++;
      assert.ok(till - from > 0.95 * e.own - 2 / FPS, `${says}: ${(till - from).toFixed(2)} s of its ${e.own}${till < to ? ', then another goes over it' : ''}`);
    }));
  }
  assert.ok(asked > 40, `${asked} of them`);
});

test('by lot: a border told to take longer takes longer, and is there no sooner than those that set off with it', () => {
  let asked = 0;
  for (const lot of [3, 5, 9, 26, 40]) for (const [way, of] of [['film', filmOf], ['Play', playOf]] as const) {
    const events = byLot(lot, { told: 0.3, own: 0, free: 0.15 }), g = board(events), { one } = run(g, of(g, events)), told: Array<[number, number]> = [];
    events.forEach((e, i) => e.changes.forEach((c, k) => {
      const its = one(g.steps[i][k]), says = `lot ${lot}, ${way}, day ${e.day.toFixed(0)}, block ${c.block} to ${c.to}`;
      assert.ok(its.first >= 0, `${says}: seen on its way`);
      if (!c.later) return;
      told.push([i, k]);
      if (c.near) e.changes.forEach((b, q) => { if (q !== k && !b.later && b.near && b.to === c.to) { asked++; const o = one(g.steps[i][q]); assert.ok(its.to >= o.to - 1.5 / FPS, `${says}, told ${c.later} days, is there at ${its.to.toFixed(2)} s; block ${b.block}, told nothing, at ${o.to.toFixed(2)}`); } });
    }));
    // The same history with one of them told nothing.
    for (const [i, k] of told.slice(0, 2)) {
      const without = events.map((e, a) => (a === i ? { ...e, changes: e.changes.map((c, b) => (b === k ? { ...c, later: undefined } : c)) } : e)), h = board(without), a = one(g.steps[i][k]), b = run(h, of(h, without)).one(h.steps[i][k]);
      asked++;
      assert.ok(a.to - a.from >= b.to - b.from - 1.5 / FPS, `lot ${lot}, ${way}, day ${events[i].day.toFixed(0)}, block ${events[i].changes[k].block}: told longer it takes ${(a.to - a.from).toFixed(2)} s, told nothing ${(b.to - b.from).toFixed(2)}`);
    }
  }
  assert.ok(asked > 20, `${asked} of them`);
});

test('by lot: names go with the borders as they are shown, also where events wait (D9033): no picture fails, each name stands on its country\'s land, none leaps', () => {
  const view = makeView({ lon: 0, lat: 0, zoom: Math.log2(360 / 36), rotation: 0, projection: 'equirectangular' }, 1916, 1118);
  let asked = 0;
  for (const lot of [20, 30, 42]) for (const [way, of] of [['film', filmOf], ['Play', playOf]] as const) {
    const events = byLot(lot, { told: 0.2, own: 0.4, free: 0.2 }), g = board(events), see = namesSeen(g.w, g.engine, g.spaceId, g.layerId, view), r = new MapRenderer();
    let was = new Map<string, Seen>();
    for (const { t, tr, x } of of(g, events)) {
      const { names, shown } = see(r, t, tr), says = `lot ${lot}, ${way}, ${x.toFixed(2)} s`;
      for (const [name, l] of names) {
        const a = was.get(name), far = a ? Math.hypot(a.x - l.x, a.y - l.y) * Math.min(a.clear, l.clear) : 0;
        asked++;
        assert.ok(far < 200, `${says}: ${name} leaps ${far.toFixed(0)} points`);
        // (Right under a slow front its middle may be a little over the line: a quarter of a degree, a twentieth of a block.)
        if (l.clear > 0.35 && l.on !== name) assert.ok([[-0.25, 0], [0.25, 0], [0, -0.25], [0, 0.25]].some(([u, v]) => shown(l.lon + u, l.lat + v) === name), `${says}: ${name} stands on the land of ${l.on ?? 'nobody'}`);
      }
      was = names;
    }
  }
  assert.ok(asked > 15_000, `${asked} names`);
});
