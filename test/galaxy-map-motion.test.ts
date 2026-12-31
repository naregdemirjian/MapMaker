// How the borders of a galaxy's 2D map go from one date to the next (D3056, docs/research/galaxy-map-2d/PLAN.md part 6): what
// lies between two dates, when a border is on its way and when it is there at once, and what of a picture is drawn anew for it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_GALAXY, type GalaxySettings } from '../src/space/galaxy.ts';
import { newMilkyWay } from '../src/space/galaxy6-view-on.ts';
import { workGalaxies6With } from '../src/space/galaxy6-view-work.ts';
import { type HeldSystem, mapGrounds, type MapGrounds } from '../src/space/galaxy-map-borders.ts';
import { type Box, boxOn, fewer, type MapWindow } from '../src/space/galaxy-map-ground.ts';
import { changesIn, coming, type FlowAsked, flowAsked, flowOf, leaving, type MapFlow, MapMotion, type MapState, namesAt, stateAt } from '../src/space/galaxy-map-motion.ts';
import type { Names } from '../src/space/galaxy-map-names.ts';
import type { MapLine, MapPart, Tie } from '../src/space/galaxy-map-parts.ts';
import { drawsMaps, groundsNow } from '../src/space/galaxy-map-view.ts';
import { groundsDue, madeOf } from '../src/space/galaxy-map-states.ts';
import { spaceScene } from '../src/space/scene.ts';
import type { Holding } from '../src/space/space-renderer.ts';
import { depthAt } from '../src/star-look/name-path.ts';

// ---- two dates on the default Milky Way: five powers before, the middle one gone after and another there, an outpost, more occupied, a zone that ends and one that begins

const MILKY_WAY: GalaxySettings = { ...DEFAULT_GALAXY, ...newMilkyWay() }, scene = spaceScene({ catalogue: 'galaxy', galaxy: MILKY_WAY } as never, { day: 0, ms: 0 }, () => {}), cat = scene.cat!, R = scene.radius, reach = scene.realmReach!;
const turn = (s: { x: number; y: number }): number => Math.atan2(s.y, s.x), far = (s: { x: number; y: number }): number => Math.hypot(s.x, s.y) / R, near = (s: { x: number; y: number }, at: number, out: number, within: number): boolean => Math.hypot(s.x - out * R * Math.cos(at), s.y - out * R * Math.sin(at)) < within * R;
const quarter = (s: { x: number; y: number }): string => ['east', 'north', 'west', 'south'][Math.floor((((turn(s) / Math.PI) * 2 + 4) % 4))];
const leaning = (s: { x: number; y: number }): boolean => turn(s) > 0.2 && turn(s) < 1 && far(s) > 0.48, systems = cat.stars.filter((s) => s.minor);
const outpost = (s: { x: number; y: number }): boolean => near(s, -1.9, 0.42, 0.055), comes = (s: { x: number; y: number }): boolean => near(s, 2.75, 0.62, 0.17);
const then = (s: { x: number; y: number }): string => (far(s) > 0.8 || leaning(s) ? '' : far(s) < 0.17 ? 'middle' : quarter(s)), after = (s: { x: number; y: number }): string => (far(s) > 0.8 || leaning(s) ? '' : outpost(s) ? 'north' : comes(s) ? 'new' : quarter(s));
function state(of: (s: { x: number; y: number }) => string, taken: number, ties: Tie[]): MapGrounds {
  const held: HeldSystem[] = systems.flatMap((s) => { const power = of(s); return power ? [{ id: String(s.id), x: s.x, y: s.y, power, ...(power === 'south' && turn(s) > taken ? { by: 'east' } : {}) }] : []; }), leans = systems.filter((s) => !of(s) && leaning(s)).map((s) => ({ id: String(s.id), x: s.x, y: s.y, sphere: 'east' }));
  return mapGrounds(held, reach, systems.filter((s) => !of(s) && !leaning(s)).map(({ x, y }) => ({ x, y })), { ties, leans });
}
const A = state(then, -0.6, [{ kind: 'war', a: 'east', b: 'south' }, { kind: 'neutral', a: 'south', b: 'west' }, { kind: 'closed', a: 'north', b: 'west' }]), B = state(after, -1.15, [{ kind: 'war', a: 'east', b: 'south' }, { kind: 'neutral', a: 'east', b: 'north' }, { kind: 'alliance', a: 'north', b: 'west' }]);
const asked = flowAsked(A, B)!, flow = flowOf(asked), at = (t: number): MapState => stateAt(flow, A, B, t), MOMENTS = [0.05, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9];
type Field = Pick<MapState['grounds'][number], 'win' | 'field'>;
const cells = (t: Field, is: (v: number) => boolean): number => t.field.reduce((n, v) => n + (is(v) ? 1 : 0), 0), ground = (g: MapState | MapGrounds, id: string): Field => (g.grounds as ReadonlyArray<Field & { id: string }>).find((t) => t.id === id)!, inside = (g: MapState | MapGrounds, t: Field, x: number, y: number): number => depthAt(t as never, g.h, x, y);
/** Each cell of `one`, told what `other` has there (beyond its window: nothing). */
function each(one: Field, other: Field | undefined, f: (p: number, q: number) => void): void { const { win: a } = one, b = other?.win; for (let j = 0, k = 0; j < a.ny; j++) for (let i = 0; i < a.nx; i++, k++) { const x = b ? i + a.i0 - b.i0 : -1, y = b ? j + a.j0 - b.j0 : -1; f(one.field[k], b && x >= 0 && y >= 0 && x < b.nx && y < b.ny ? other!.field[y * b.nx + x] : -1e3); } }

test('the way begins as the borders of the date before and ends as those of the date after, to the point', () => {
  assert.deepEqual([...asked.grounds].sort(), ['east', 'middle', 'new', 'north', 'south', 'west']);
  for (const [t, g] of [[0, A], [1, B]] as const) {
    const s = at(t); assert.equal(s.at, t); for (const q of s.grounds) each(q, ground(g, q.id), (p, r) => { assert.ok(p > 0 === r > 0, `${q.id} at ${t}: ${p}, ${r}`); if (Math.abs(r) < g.h) assert.ok(Math.abs(p - r) < 1e-4, `${q.id} at ${t}: ${p}, ${r}`); });
    // (what is occupied, seen in the ground it is a part of)
    const part = (o: MapState | MapGrounds): MapPart => (o.parts as MapPart[]).find((p) => p.kind === 'occupied')!, own = ground(g, 'south'); let wrong = 0; each(part(s), part(g), (p, r) => { if (Math.abs(r) > 0.3 * g.h && Math.abs(r) < 3 && p > 0 !== r > 0) wrong++; }); assert.equal(wrong, 0); assert.ok(cells(own, (v) => v > 0) > 0);
  }
});

test('no two grounds ever lie on each other, and the gap between them stays', () => {
  for (const t of MOMENTS) { const { grounds } = at(t); for (let i = 0; i < grounds.length; i++) for (let j = i + 1; j < grounds.length; j++) { let most = -Infinity; each(grounds[i], grounds[j], (p, q) => { if (p > -4 && q > -4 && p + q > most) most = p + q; }); assert.ok(most < -0.45, `${grounds[i].id} and ${grounds[j].id} at ${t}: ${most.toFixed(2)}`); } }
});

test('what comes where nothing of its power was swells from its own middle, evenly, and the ground round it gives way; a power that goes shrinks to nothing, one that comes grows from nothing', () => {
  const spots = systems.filter(outpost), mid = { x: spots.reduce((n, s) => n + s.x, 0) / spots.length / B.unit, y: spots.reduce((n, s) => n + s.y, 0) / spots.length / B.unit }; assert.ok(spots.length >= 2);
  /** The cells of a power near the outpost, and all it has. */
  const here = (t: number): number => { const g = ground(at(t), 'north'); let n = 0; g.field.forEach((v, k) => { if (v > 0 && Math.hypot(((k % g.win.nx) + g.win.i0) * B.h - mid.x, (Math.floor(k / g.win.nx) + g.win.j0) * B.h - mid.y) < 14) n++; }); return n; }, all = (id: string) => (t: number): number => cells(ground(at(t), id), (v) => v > 0), steps = Array.from({ length: 11 }, (_, i) => i / 10);
  for (const [what, size, comes_] of [['the outpost', here, true], ['the new power', all('new'), true], ['the power that goes', all('middle'), false]] as const) {
    const n = steps.map(size), from = comes_ ? n : [...n].reverse(), full = from[10]; assert.ok(from[0] === 0 && full > 60, `${what}: ${n}`); for (let i = 1; i < 11; i++) { assert.ok(from[i] >= from[i - 1], `${what} only grows: ${n}`); assert.ok(from[i] - from[i - 1] < 0.45 * full, `${what} does not come all at once: ${n}`); } assert.ok(from[5] > 0.02 * full, `${what} is there half way: ${n}`);
  }
  const half = at(0.6); assert.ok(inside(half, ground(half, 'north'), mid.x, mid.y) > 0 && inside(half, ground(half, 'south'), mid.x, mid.y) < 0);
});

test('a neutral zone lies between its two sides at every moment, on nobody\'s ground: one that begins opens there, one that ends closes', () => {
  const of = (s: MapState, a: string): MapState['parts'][number] => s.parts.find((p) => p.kind === 'neutral' && [p.own, p.other].includes(a))!, wide = (t: number, a: string): number => 2 * of(at(t), a).field.reduce((m, v) => Math.max(m, v), 0);
  for (const t of MOMENTS) { const s = at(t); for (const a of ['west', 'north']) { const p = of(s, a); for (const g of s.grounds) { let on = 0; each(p, g, (z, v) => { if (z > 0.3 && v > 0.3) on++; }); assert.equal(on, 0, `${g.id} at ${t}`); } } }
  const opens = MOMENTS.map((t) => wide(t, 'north')), closes = MOMENTS.map((t) => wide(t, 'west')); for (let i = 1; i < MOMENTS.length; i++) assert.ok(opens[i] > opens[i - 1] - 0.05 && closes[i] < closes[i - 1] + 0.05, `${opens.map((v) => v.toFixed(1))}; ${closes.map((v) => v.toFixed(1))}`); assert.ok(opens.at(-1)! > 3 && closes[0] > 3 && opens[0] < 2 && closes.at(-1)! < 2);
  assert.ok((of(at(0.02), 'north').fade ?? 1) < 0.2 && of(at(0.5), 'north').fade === undefined, 'and comes softly');
});

test('a front runs along the borders where they are now; at both ends it is the front of that date; the rest of the lines go out and come in', () => {
  const front = (s: { lines?: readonly MapLine[] }): number[][] => s.lines!.filter((l) => l.kind === 'war').flatMap((l) => l.ways.flatMap((w) => Array.from({ length: w.length / 2 }, (_, i) => [w[2 * i], w[2 * i + 1]]))), off = (p: number[][], q: number[][]): number => p.reduce((m, [x, y]) => Math.max(m, q.reduce((n, [u, v]) => Math.min(n, Math.hypot(x - u, y - v)), Infinity)), 0);
  for (const [t, g] of [[0, A], [1, B]] as const) { const p = front(at(t)), q = front(g); assert.ok(p.length > 20); assert.ok(off(p, q) < 2.5 && off(q, p) < 2.5, `at ${t}: ${off(p, q).toFixed(2)}, ${off(q, p).toFixed(2)}`); }
  for (const t of MOMENTS) { const s = at(t), occupied = s.parts.find((p) => p.kind === 'occupied')!; for (const [x, y] of front(s)) { const e = inside(s, ground(s, 'east'), x, y), o = inside(s, ground(s, 'south'), x, y), c = inside(s, occupied, x, y); assert.ok(Math.min(Math.abs(e), Math.abs(o), o > 0 ? Math.abs(c) : Infinity) < 2, `at ${t}: ${[x, y, e, o, c].map((v) => v.toFixed(1))}`); } }
  const kinds = (t: number): Array<[string, number]> => at(t).lines.map((l): [string, number] => [`${l.kind} ${l.a} ${l.b}`, Math.round(100 * ((l as { fade?: number }).fade ?? 1))]).sort(); assert.ok(kinds(0.2).some(([k, f]) => k === 'closed north west' && f === 50) && !kinds(0.5).some(([k]) => k.startsWith('closed')) && !kinds(1).some(([k]) => k === 'neutral south west'));
  assert.deepEqual([leaving(0), leaving(0.4), coming(0.6), coming(1)], [1, 0, 0, 1]);
});

test('two dates that look the same: no way; a small change names what it touches, and only so much of the picture is drawn anew', () => {
  assert.equal(flowAsked(A, A), null); assert.equal(flowAsked(A, { ...A, grounds: A.grounds.map((g) => ({ ...g, field: g.field.slice() })) }), null); assert.equal(flowAsked(null, null), null);
  const few = state((s) => (near(s, 2.6, 0.75, 0.09) ? '' : then(s)), -0.6, [{ kind: 'war', a: 'east', b: 'south' }, { kind: 'neutral', a: 'south', b: 'west' }, { kind: 'closed', a: 'north', b: 'west' }]), q = flowAsked(A, few)!; assert.deepEqual(q.grounds, ['north'], 'one power gives some systems up');
  const small = flowOf(q), seen = { out: 6, in: 6, parts: 6, line: 2 }, size = (f: MapFlow): number => changesIn(f, seen).reduce((n, [i0, j0, i1, j1]) => n + (i1 - i0) * (j1 - j0), 0), whole = A.grounds.reduce((n, g) => n + cells(g, (v) => v > 0), 0); assert.ok(size(small) > 0 && size(small) < 0.12 * whole, `${size(small)} of ${whole}`); assert.ok(size(flow) > 3 * size(small));
  // (outside the boxes nothing that is seen looks otherwise, at any moment)
  for (const f of [small, flow]) { const boxes = changesIn(f, seen); for (const m of f.grounds) for (let j = 0, k = 0; j < m.win.ny; j++) for (let i = 0; i < m.win.nx; i++, k++) { const [a, b] = [m.a[k], m.b[k]]; if (Math.abs(a - b) < 0.02 || Math.max(a, b) < -seen.out || Math.min(a, b) >= seen.in) continue; const x = i + m.win.i0, y = j + m.win.j0; assert.ok(boxes.some((q_) => x >= q_[0] && x < q_[2] && y >= q_[1] && y < q_[3]), `${m.id} ${x},${y}`); } }
});

test('boxes on a turned map, and two that lie close drawn as one', () => {
  const w: MapWindow = { width: 1000, height: 600, at: [500, 0], ly: 10, turn: 0, size: 1 }; assert.deepEqual(boxOn(w, [0, 0, 1000, 500]), [450, 300, 550, 350]); assert.deepEqual(boxOn({ ...w, turn: Math.PI / 2 }, [0, 0, 1000, 500]).map(Math.round), [500, 250, 550, 350]);
  const boxes: Box[] = [[0, 0, 100, 100], [110, 0, 200, 100], [900, 500, 950, 550]]; assert.deepEqual(fewer(boxes, 2000), [[0, 0, 200, 100], [900, 500, 950, 550]]); assert.equal(fewer(boxes, 500).length, 3); assert.equal(fewer(boxes, 1e9).length, 1);
});

// ---- names

test('a power\'s name goes with its ground, letter by letter; one that would run another way goes out and comes in; any other stands or goes out and comes in', () => {
  const letters = (x: number, y: number, turned: number) => [...'REACH'].map((c, i) => ({ c, x: x + 10 * i * Math.cos(turned), y: y + 10 * i * Math.sin(turned), turn: turned })), name = (id: string, x: number, y: number, turned = 0, size = 20) => ({ of: 'power' as const, id, text: 'Reach', size, letters: letters(x, y, turned) });
  const beside = (id: number, dx: number) => ({ id, kind: 'system' as const, name: `S${id}`, dx, dy: 0, w: 30 }), names = (bent: Names['bent'], at_: Names['beside']): Names => ({ scale: 1, turn: 0, bent, beside: at_, rings: [], out: new Set() }), was = names([name('a', 0, 0), name('b', 100, 0)], [beside(1, 8), beside(2, 8), beside(3, 8)]), now = names([name('a', 40, 20, 0.4, 30), name('b', 150, 0, Math.PI)], [beside(1, 8), beside(2, -40), beside(4, 8)]);
  const half = namesAt(was, now, 0.5), a = half.bent.filter((b) => b.id === 'a'); assert.equal(a.length, 1); assert.deepEqual([a[0].size, a[0].letters[0].x, a[0].letters[0].y, a[0].letters[0].turn, a[0].fade], [25, 20, 10, 0.2, undefined]);
  const seen = (t: number, id: string) => namesAt(was, now, t).bent.filter((b) => b.id === id).map((b) => [Math.round(b.letters[0].x), b.letters[0].turn, Math.round(100 * (b.fade ?? 1))]); assert.deepEqual([0, 0.2, 0.5, 0.8, 1].map((t) => seen(t, 'b')), [[[100, 0, 100]], [[100, 0, 50]], [], [[150, Math.PI, 50]], [[150, Math.PI, 100]]]);
  const by = (t: number): Array<[number, number, number]> => namesAt(was, now, t).beside.map((n): [number, number, number] => [n.id, n.dx, Math.round(100 * (n.fade ?? 1))]); assert.deepEqual(by(0), [[1, 8, 100], [2, 8, 100], [3, 8, 100]]); assert.deepEqual(by(0.5), [[1, 8, 100]]); assert.deepEqual(by(0.8), [[1, 8, 100], [2, -40, 50], [4, 8, 50]]); assert.deepEqual(by(1), [[1, 8, 100], [2, -40, 100], [4, 8, 100]]);
});

// ---- when a border is on its way, and when it is there at once

const row = (cut: number): MapGrounds => mapGrounds(Array.from({ length: 12 }, (_, i) => ({ id: String(i), x: 900 * i, y: 0, power: i < cut ? 'a' : 'b' })), 1000), [G1, G2, G3] = [4, 6, 8].map(row), settle = (): Promise<void> => new Promise((r) => { setTimeout(r, 0); });
/** A map's motion, its ways made when `make` is called. */
function moves() { const asks: Array<{ a: FlowAsked; done: (f: MapFlow) => void; fail: (e: Error) => void }> = []; let told = 0; const motion = new MapMotion((a) => new Promise((done, fail) => { asks.push({ a, done, fail }); }), () => told++); return { motion, asks, told: () => told, make: async (i = asks.length - 1) => { asks[i].done(flowOf(asks[i].a)); await settle(); } }; }

test('the date is another: the borders go there in nine tenths of a second by the clock, and rest exactly as they are at that date', async () => {
  const { motion, asks, make, told } = moves(), map = {}; assert.deepEqual(motion.step(map, G1, false, 100, 0), { grounds: G1, way: null }, 'first seen: as they are');
  assert.deepEqual(motion.step(map, G1, true, 200, 10), { grounds: G1, way: null }, 'those of the new date are still being made'); assert.equal(asks.length, 0);
  assert.deepEqual(motion.step(map, G2, false, 200, 20), { grounds: G1, way: null }); assert.equal(asks.length, 1); await make(); assert.equal(told(), 1, 'the map is told that there is something to draw');
  let now = 1000, s = motion.step(map, G2, false, 200, now); assert.equal(s.way!.at, 0); assert.equal(s.grounds, G2); const at_: number[] = []; for (;;) { s = motion.step(map, G2, false, 200, now += 20); if (!s.way) break; at_.push(s.way.at); }
  assert.ok(at_.every((v, i) => !i || v >= at_[i - 1]) && at_.at(-1)! < 1 && Math.abs(at_.length - 46) < 3, `${at_.length} pictures, twenty milliseconds apart`); assert.deepEqual(s, { grounds: G2, way: null }); assert.deepEqual(motion.step(map, G2, false, 200, now + 9000), { grounds: G2, way: null });
  // (a picture that comes late does not make the border leap)
  motion.step(map, G1, false, 100, now); await make(); motion.step(map, G1, false, 100, now); motion.step(map, G1, false, 100, now += 10); const one = motion.step(map, G1, false, 100, now += 10).way!.at; assert.ok(motion.step(map, G1, false, 100, now + 5000).way!.at < one + 0.12);
});

test('what the user changes at a date is there at once, also while a border is on its way; so is another map, and one without a date', async () => {
  const { motion, asks, make } = moves(), map = {}; motion.step(map, G1, false, 100, 0); assert.deepEqual(motion.step(map, G2, false, 100, 10), { grounds: G2, way: null }, 'a system given, a control dragged'); motion.step(map, G2, true, 100, 20); assert.deepEqual(motion.step(map, G3, false, 100, 30), { grounds: G3, way: null }, 'made a moment later'); assert.equal(asks.length, 0);
  motion.step(map, G1, false, 200, 40); await make(); assert.ok(motion.step(map, G1, false, 200, 50).way); assert.deepEqual(motion.step(map, G2, false, 200, 60), { grounds: G2, way: null });
  assert.deepEqual(motion.step({}, G3, false, 300, 70), { grounds: G3, way: null }, 'another map'); assert.deepEqual(motion.step(map, G1, false, undefined, 80), { grounds: G1, way: null }); assert.deepEqual(motion.step(map, G2, false, undefined, 90), { grounds: G2, way: null }); assert.equal(asks.length, 1);
});

test('a date that runs on: one way after the other, quicker where the next waits; the same borders at another date: nothing; borders before any there were, and after', async () => {
  const { motion, asks, make } = moves(), map = {}; let now = 0; motion.step(map, G1, false, 100, now); motion.step(map, G2, false, 200, now); await make(); motion.step(map, G2, false, 200, now); motion.step(map, G2, false, 200, now += 20); const slow = motion.step(map, G2, false, 200, now += 20).way!.time - 0;
  motion.step(map, G3, false, 300, now); assert.equal(asks.length, 2); assert.equal(asks[1].a.before.grounds.length > 0, true); await make(); const from = motion.step(map, G3, false, 300, now).way!.time, quick = motion.step(map, G3, false, 300, now += 20).way!; assert.ok(quick.time - from > 2.5 * slow, `${quick.time - from} against ${slow}`); assert.equal(quick.to, G2);
  let s = motion.step(map, G3, false, 300, now); while (s.way?.to === G2) s = motion.step(map, G3, false, 300, now += 20); assert.equal(s.way!.to, G3, 'and on, without a stop'); assert.equal(s.way!.from, G2); while (s.way) s = motion.step(map, G3, false, 400, now += 50); assert.equal(s.grounds, G3); assert.equal(asks.length, 2);
  assert.deepEqual(motion.step(map, null, false, 500, now), { grounds: G3, way: null }); await make(); s = motion.step(map, null, false, 500, now); assert.equal(s.way!.to, null); while (s.way) s = motion.step(map, null, false, 500, now += 50); assert.deepEqual(s, { grounds: null, way: null }); motion.step(map, G1, false, 600, now); await make(); assert.equal(motion.step(map, G1, false, 600, now).way!.from, null);
});

test('a border on its way stands still while the map itself is moved where that is slow; where no way can be made the new borders are there', async (t) => {
  const { motion, asks, make } = moves(), map = {}; motion.step(map, G1, false, 100, 0); motion.step(map, G2, false, 200, 0); await make(); let now = 0; motion.step(map, G2, false, 200, now); motion.step(map, G2, false, 200, now += 50); const was = motion.step(map, G2, false, 200, now += 50).way!.time; assert.equal(motion.step(map, G2, false, 200, now += 50, true).way!.time, was); assert.ok(motion.step(map, G2, false, 200, now += 50).way!.time > was);
  t.mock.method(console, 'warn', () => {}); const other = moves(); other.motion.step(map, G1, false, 100, 0); other.motion.step(map, G2, false, 200, 0); other.asks[0].fail(new Error('gone')); await settle(); assert.deepEqual(other.motion.step(map, G2, false, 200, 10), { grounds: G2, way: null }); assert.equal(asks.length, 1);
});

test('a date that runs on faster than borders are made: the last ones made are shown, with who held what then', async () => {
  const work: Array<(g: MapGrounds) => void> = []; workGalaxies6With((_task, _args) => new Promise((done) => { work.push(done as never); })); const end = drawsMaps(() => {}), of = { ...cat, stars: cat.stars } as typeof cat, holds = [100, 200, 300].map((n) => new Map(systems.slice(0, n).map((s) => [s.id, { owner: 'a', name: 'A', color: '#ff0000' } as Holding]))), made = (n: number): MapGrounds => ({ unit: n, h: 1, grounds: [] });
  groundsNow(of, reach, holds[0]); work[0](made(1)); await settle(); assert.equal(groundsNow(of, reach, holds[0])!.unit, 1); assert.equal(groundsDue(of), false); groundsNow(of, reach, holds[1]); assert.equal(groundsDue(of), true); assert.equal(groundsNow(of, reach, holds[2])!.unit, 1);
  work[1](made(2)); await settle(); const g = groundsNow(of, reach, holds[2])!; assert.equal(g.unit, 2, 'not of this date yet, but nearer to it'); assert.equal(groundsDue(of), true); assert.equal(madeOf(g)!.holdings, holds[1]); work[2](made(3)); await settle(); assert.equal(groundsNow(of, reach, holds[2])!.unit, 3); assert.equal(groundsDue(of), false); end(); workGalaxies6With(null as never);
});
