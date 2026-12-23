// Step 7 of the overhaul of border transitions (docs/research/borders/hold-the-line.py; D9010): the next step holds the
// line. Behind a longer move still on its way land falls only when the land behind it has fallen: one connected line,
// no islands; far from it the next step keeps its own date. The field of such a line by itself, then small histories
// through the engine and the renderer: several longer moves, a chain, moves of one day in either order.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { betweenAt, buildFrontField, comesAt, fallsAt, insideAt, levelAt, stretchFor, type FrontField, type FrontSource, type Rings } from '../src/render-engine/front-field.ts';
import { easeOf } from '../src/render-engine/front-moves.ts';
import { underOf } from '../src/render-engine/front-layers.ts';
import { MapRenderer } from '../src/render-engine/map-renderer.ts';
import { World } from '../src/world-model/world.ts';
import { Engine, type TransitionSpec } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { gregorian, add, instant, type Instant } from '../src/core-time/index.ts';
import { lonLatToVec } from '../src/geo-kernel/vec.ts';
import { ring, rng } from './helpers.ts';

const EASINGS = ['linear', 'smooth', 'in', 'out', 'setOff', 'arrive'];
/** The way back of an easing, found by halving. */
const back = (kind: string) => (y: number): number => { let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (easeOf(kind, m) < y) lo = m; else hi = m; } return (lo + hi) / 2; };

test('a place never falls earlier for a longer wait, nor for a longer way; with nothing to wait for it falls on its own date', () => {
  for (const kind of EASINGS) {
    const ease = (x: number) => easeOf(kind, x), un = back(kind);
    for (let i = 0; i <= 20; i++) assert.ok(Math.abs(fallsAt(0, i / 20, ease, un) - un(i / 20)) < 1e-6, `${kind}: by itself`);
    for (let y = 0; y <= 1.0001; y += 0.1) for (let w = 0, was = -1; w < 6; w += 0.05) { const f = fallsAt(w, y, ease, un); assert.ok(f >= was - 1e-6, `${kind}: way ${y}, wait ${w}`); assert.ok(f >= w - 1e-6, `${kind}: before its wait is over`); was = f; }
    for (let w = 0; w < 6; w += 0.25) for (let y = 0, was = -1; y <= 1.0001; y += 0.05) { const f = fallsAt(w, y, ease, un); assert.ok(f >= was - 1e-6, `${kind}: wait ${w}, way ${y}`); was = f; }
    for (const w of [0.5, 1, 3, 8]) assert.ok(Math.abs(fallsAt(w, 1, ease, un) - stretchFor(w)) < 1e-6, `${kind}: done when its own time after says`);
  }
});

// ---- the field of a line

const crooked = (y: number, wide: number, seed: number): Array<[number, number]> => { const r = rng(seed), out: Array<[number, number]> = []; for (let x = 0; x <= wide + 1e-9; x += 0.25) out.push([x, y + 0.5 * Math.sin(x * 1.3 + seed) + r.float(-0.15, 0.15)]); return out; };
/** A band of land under a crooked border, and that border as lines with a wait at each end. */
function band(wide: number, seed: number, wait: (x: number) => number): { rings: Rings; lonlat: number[]; waits: number[]; top: Array<[number, number]> } {
  const top = crooked(3, wide, seed), low = crooked(0, wide, seed + 7);
  const lonlat: number[] = [], waits: number[] = [];
  for (let i = 0; i + 1 < top.length; i++) { lonlat.push(...top[i], ...top[i + 1]); waits.push(wait(top[i][0]), wait(top[i + 1][0])); }
  return { rings: [[...top, ...low.reverse()]] as unknown as Rings, lonlat, waits, top };
}
const line = (b: { lonlat: number[]; waits: number[] }, kind = 'smooth', stretch?: number): FrontSource => ({ kind: 'line', lonlat: b.lonlat, waits: b.waits, ease: (x) => easeOf(kind, x), unease: back(kind), ...(stretch ? { stretch } : {}) });
const shape = { roughness: 0, seed: 1, cells: 108 };

test('with nothing to wait for the line is as from the border by itself', () => {
  const b = band(12, 3, () => 0), f = buildFrontField(b.rings, line(b), shape)!, g = buildFrontField(b.rings, { kind: 'seeds', lonlat: b.lonlat }, shape)!;
  assert.equal(f.stretch, undefined);
  assert.deepEqual([f.nx, f.ny], [g.nx, g.ny]);
  // (But for the cells the border itself passes through: those beyond it are behind the line, D9013.)
  let worst = 0, ahead = 0;
  for (let c = 0; c < f.at.length; c++) if (f.inside[c]) { const d = f.at[c] - g.at[c]; if (g.at[c] > 0.04) worst = Math.max(worst, Math.abs(d)); else ahead = Math.max(ahead, d); }
  assert.ok(worst < 0.02 && ahead < 0.02, `within a fiftieth of the way everywhere (${worst}, ${ahead})`);
});

/** At a level, the parts of the reached land that do not hang together with the border's first places (cells). */
function loose(f: FrontField, level: number, start: Set<number>): number {
  const reached = (c: number) => f.inside[c] === 1 && f.at[c] <= level, seen = new Set<number>(), queue: number[] = [];
  for (const c of start) if (reached(c)) { seen.add(c); queue.push(c); }
  for (let q = 0; q < queue.length; q++) { const c = queue[q], i = c % f.nx; for (const [d, ok] of [[-1, i > 0], [1, i < f.nx - 1], [-f.nx, c >= f.nx], [f.nx, c < f.nx * (f.ny - 1)], [-f.nx - 1, i > 0 && c >= f.nx], [-f.nx + 1, i < f.nx - 1 && c >= f.nx], [f.nx - 1, i > 0 && c < f.nx * (f.ny - 1)], [f.nx + 1, i < f.nx - 1 && c < f.nx * (f.ny - 1)]] as Array<[number, boolean]>) if (ok && reached(c + d) && !seen.has(c + d)) { seen.add(c + d); queue.push(c + d); } }
  let n = 0;
  for (let c = 0; c < f.at.length; c++) if (reached(c) && !seen.has(c)) n++;
  return n;
}

test('whatever the waits are, the land reached hangs together with the border, and nothing falls before its wait is over', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const r = rng(seed * 97), steps = Array.from({ length: 13 }, () => (r.bool(0.4) ? 0 : r.float(0, 3)));
    const wait = (x: number) => { const i = Math.min(11, Math.floor(x)), k = x - i; return seed % 2 ? steps[i] : steps[i] * (1 - k) + steps[i + 1] * k; };
    const kind = EASINGS[seed % EASINGS.length], b = band(12, seed, wait), f = buildFrontField(b.rings, line(b, kind), shape)!, un = back(kind);
    const K = f.stretch ?? 1, longest = Math.max(...b.waits);
    assert.ok(K >= Math.max(1, longest) && K <= stretchFor(longest) + 1e-6, `seed ${seed}: takes as long as its longest wait asks (${K} for ${longest})`);
    // The cells at the border.
    const start = new Set<number>();
    for (const [x, y] of b.top) { const i = Math.floor((x - f.west) / f.dlon), j = Math.floor((f.north - y) / f.dlat); for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) if (i + di >= 0 && i + di < f.nx && j + dj >= 0 && j + dj < f.ny) start.add((j + dj) * f.nx + i + di); }
    for (let level = 0.02; level <= 1; level += 0.02) assert.equal(loose(f, level, start), 0, `seed ${seed}, level ${level.toFixed(2)}: no island`);
    // (In the move's own time, less a cell's way: the border lies between two cells.)
    for (let i = 4; i + 4 < b.top.length; i++) {
      const [x, y] = b.top[i], least = Math.min(...b.waits.slice(Math.max(0, 2 * i - 8), 2 * i + 8)), q: [number, number] = [x, y - 0.12];
      if (insideAt(f, q[0], q[1])) assert.ok(K * un(levelAt(f, q[0], q[1])) >= least - 0.12, `seed ${seed}: at ${x} it waits`);
    }
  }
});

test('far from the held part the line keeps its own date', () => {
  // A long band, held at its first tenth for three times the move's own time.
  const b = band(40, 5, (x) => (x < 4 ? 3 : 0)), f = buildFrontField(b.rings, line(b), { ...shape, cells: 160 })!, plain = band(40, 5, () => 0), g = buildFrontField(plain.rings, line(plain), { ...shape, cells: 160 })!;
  const un = back('smooth');
  assert.ok(f.stretch! > 3.5);
  for (let x = 14; x < 39; x += 1) for (const y of [2, 1.2]) assert.ok(Math.abs(f.stretch! * un(levelAt(f, x, y)) - un(levelAt(g, x, y))) < 0.04, `at ${x}, ${y}: on its own date`);
  // And next to it, it waits.
  assert.ok(f.stretch! * un(levelAt(f, 1.5, 2)) >= 3);
});

test('the line sets off from the border itself, at the moment its wait there is over (D9013)', () => {
  // (From the middle of the first cells it stood still beside the front it takes over from, for as long as that needs for half a cell.)
  for (const cells of [32, 48, 108]) {
    const wait = (x: number) => x / 12, b = band(12, 3, wait), f = buildFrontField(b.rings, line(b), { ...shape, cells })!;
    let worst = 0, across = 0;
    for (let i = 0; i + 1 < b.top.length; i++) for (const u of [0.25, 0.75]) {
      const x = b.top[i][0] + (b.top[i + 1][0] - b.top[i][0]) * u, y = b.top[i][1] + (b.top[i + 1][1] - b.top[i][1]) * u;
      if (x < 1 || x > 11) continue;
      const due = easeOf('smooth', wait(x) / f.stretch!), at = betweenAt(f, x, y);
      worst = Math.max(worst, Math.abs(at - due)); across = Math.max(across, Math.abs(betweenAt(f, x, y - f.dlat) - at));
    }
    assert.ok(worst < 0.6 * across, `at the border when its wait is over, to half of what the front does in a cell (${cells} cells: ${worst} of ${across})`);
  }
});

test('a front that sets off within land, where another stands: from that line, not from the middles of the cells (D9013)', () => {
  // West stands as far as a slanting line across a box; what is taken back goes on from there.
  const box: Array<[number, number]> = [[0, 0], [10, 0], [10, 3], [0, 3]], stands = (y: number) => 3 + 0.4 * y;
  const from = (held: (lon: number, lat: number) => boolean | number) => buildFrontField([box] as unknown as Rings, { kind: 'seeds', lonlat: [0, 3, 0, 0], held }, { ...shape, cells: 48 })!;
  const uneven = (f: FrontField) => { const at: number[] = []; for (let y = 0.4; y <= 2.6; y += 0.05) at.push(betweenAt(f, stands(y) + 0.6, y)); return Math.max(...at) - Math.min(...at); };
  const line = uneven(from((x, y) => stands(y) - x)), steps = uneven(from((x, y) => x <= stands(y)));
  assert.ok(line < 0.4 * steps, `as far from it everywhere at the same moment (${line}; by its cells alone ${steps})`);
});

test('a line that goes from one border to the next: every place of it on its way until the end, and no land beyond a narrow neck falls first', () => {
  // A strip one degree deep on the left and four on the right; its lower side is where the line comes to rest.
  const deep = (x: number) => (x < 6 ? 1 : 4), top: Array<[number, number]> = [[0, 0], [12, 0]], low: Array<[number, number]> = [[0, -1], [6, -1], [6, -4], [12, -4]];
  const lines = (l: Array<[number, number]>) => l.slice(1).flatMap((q, i) => [...l[i], ...q]), strip: Rings = [[...top, ...[...low].reverse()]];
  const f = buildFrontField(strip, { kind: 'seeds', lonlat: lines(top), until: lines(low) }, { roughness: 0, seed: 1 })!, one = buildFrontField(strip, { kind: 'seeds', lonlat: lines(top) }, { roughness: 0, seed: 1 })!;
  for (const x of [1, 3, 5, 7.5, 9, 11]) for (const part of [0.25, 0.5, 0.75]) if (x < 5 || x > 7.6) assert.ok(Math.abs(levelAt(f, x, -part * deep(x)) - part) < 0.1, `${part} of the way at ${x}: ${levelAt(f, x, -part * deep(x))}`);
  assert.ok(levelAt(one, 3, -0.9) < 0.3, 'as from the border alone the shallow part is over early');
  // A room behind a neck: its middle lies far from the border and near nothing it comes to rest at but the walls.
  const room: Array<[number, number]> = [[0, 0], [4, 0], [4, -2], [2.3, -2], [2.3, -3], [5, -3], [5, -7], [0, -7], [0, -3], [1.7, -3], [1.7, -2], [0, -2]], g = buildFrontField([room], { kind: 'seeds', lonlat: [0, 0, 4, 0], until: lines(room.slice(1).concat([room[0]])) }, { roughness: 0, seed: 1 })!;
  for (let L = 0.05; L < 1; L += 0.05) {
    const { nx, ny, inside, at } = g, seen = new Uint8Array(nx * ny), queue: number[] = [];
    for (let c = 0; c < nx * ny; c++) if (inside[c] && at[c] <= L && g.north - (Math.floor(c / nx) + 0.5) * g.dlat > -1.5 * g.dlat) { seen[c] = 1; queue.push(c); }
    while (queue.length) { const c = queue.pop()!; for (const n of [c - 1, c + 1, c - nx, c + nx]) if (n >= 0 && n < nx * ny && inside[n] && !seen[n] && at[n] <= L) { seen[n] = 1; queue.push(n); } }
    for (let c = 0; c < nx * ny; c++) assert.ok(!(inside[c] && at[c] <= L) || seen[c], `an island at level ${L.toFixed(2)}`);
  }
});

test('how a front comes at an edge: head-on, along it, also at the corner where it ends, or away from it', () => {
  // A strip taken from its west side to its east side.
  const box: Array<[number, number]> = [[0, 0], [8, 0], [8, 2], [0, 2]], f = buildFrontField([box] as unknown as Rings, { kind: 'seeds', lonlat: [0, 2, 0, 0] }, shape)!;
  const at = (p: [number, number], q: [number, number], side: number) => comesAt(f, [...p, ...q], [side])[0];
  assert.ok(at([8, 1.2], [8, 0.8], 1) > 0.9, 'its far side: head-on (the land beyond lies east of it: left of a line going south)');
  assert.ok(Math.abs(at([4, 0], [4.4, 0], -1)) < 0.2, 'its long side: along it');
  assert.ok(Math.abs(at([7.6, 0], [8, 0], -1)) < 0.35, 'also in the corner where it ends');
  assert.ok(at([0, 1.2], [0, 0.8], -1) < -0.9, 'its near side: it sets off from there');
});

// ---- small histories

const base = gregorian.fromCivil({ year: 1900, month: 1, day: 1 }), START = instant(-Infinity, 0), on = (d: number): Instant => { const day = Math.floor(d); return { ...add(base, day), ms: Math.round((d - day) * 86_400_000) }; };
interface Step { at: number; from: number; to: number; days: number; low?: number; high?: number; hand?: boolean; style?: 'border' | 'advance'; alone?: boolean }

/** West holds 0 to 2, Middle the rest as far as 14 (`other`: from there on another country); each step gives West a stretch of it (from, to), as moving for so many days. */
function row(steps: Step[], other = 14) {
  const w = new World(), spaceId = cmd.seedProject(w, 'Line').result.spaceId, layerId = w.all('layer')[0].id, engine = new Engine(w);
  const W = cmd.createEntity(w, { type_id: 'polity', name: 'West' }).result, M = cmd.createEntity(w, { type_id: 'polity', name: 'Middle' }).result;
  const paint = (x0: number, x1: number, value: string, mode: cmd.EditMode, transition: TransitionSpec | null = null, y0 = 0, y1 = 6) => cmd.paintTerritory(w, engine, { spaceId, layerId, ring: ring([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), value, snap: 1e-7, mode, transition });
  paint(0, 2, W, { kind: 'correct', t: START });
  paint(2, other, M, { kind: 'correct', t: START });
  if (other < 14) paint(other, 14, cmd.createEntity(w, { type_id: 'polity', name: 'Other' }).result, { kind: 'correct', t: START });
  for (const s of steps) {
    const ev = cmd.createEvent(w, { name: `day ${s.at}`, start: on(s.at), end: s.hand === false ? on(s.at + s.days) : null }).result;
    paint(s.from, s.to, W, { kind: 'new', eventId: ev, at: on(s.at) }, { style: s.style ?? 'border', easing: 'smooth', inTurn: true, ...(s.alone ? { alone: true } : {}), ...(s.hand === false ? {} : { for: { n: s.days, unit: 'day' } }) }, s.low, s.high);
  }
  const arr = w.arrangements.get(spaceId)!, R: any = new MapRenderer(), look = { roughness: 0, terrain: 0 }, lookOf = () => look; // eslint-disable-line @typescript-eslint/no-explicit-any
  /** Whose each place is on a day, along the row at this height; and what the moves say of themselves. */
  const at = (day: number, y: number) => {
    R.lastMoveNotes = [];
    const { states, clock } = R.bordersAt(w, engine, spaceId, layerId, on(day), arr, undefined, { eventLooks: new Map(), project: null, own: false, lookOf }), env = R.moveEnv(arr, engine, spaceId, layerId, clock, lookOf);
    let out = '';
    for (let x = 0.1; x < 14; x += 0.2) {
      const f = arr.locate(lonLatToVec(x, y)), st = states.get(f);
      let v = st?.value ?? null;
      if (st?.transition) {
        const list = [{ a: st.assignment, spec: st.transition.spec, progress: st.transition.progress, from: st.transition.from, move: env.moves.moveAt(st.assignment, f, true)?.id }, ...(underOf(st) ?? [])];
        v = list[list.length - 1].from;
        for (const l of list) { const fd = R.moveField(arr, env, env.moves.byMoveId(l.move), l.a, l.spec, look, 72, 0), lv = easeOf(l.spec.easing, l.progress); if (fd && lv > 0 && levelAt(fd, x, y) <= lv) { v = l.a.value; break; } }
      }
      out += v === W ? 'W' : '.';
    }
    // (Which of the change's land waits is told too, D9016: here all of it, or one part.)
    const waits = (R.lastMoveNotes as Array<{ effectId: string; note: string; by?: string; faces?: number[] }>).filter((n) => n.note === 'waits long').map(({ faces, ...n }) => { assert.ok(faces!.length > 0); return n; });
    return { out, waits };
  };
  const effects = w.all('effect').map((e) => e.id);
  return { at, effects: effects.slice(effects.length - steps.length) };
}
/** One line at every height on every day: West's land ends once and does not begin again. Told: how far it reaches on each day. */
function oneLine(h: ReturnType<typeof row>, days: number[], what: string): number[] {
  return days.map((d) => { let far = 0; for (const y of [0.5, 3, 5.5]) { const { out } = h.at(d, y); assert.ok(/^W+\.*$/.test(out), `${what}, day ${d}, height ${y}: ${out}`); far = Math.max(far, out.lastIndexOf('W') + 1); } return far; });
}
const days = (from: number, to: number, step: number) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

test('a landing: one straight front, as far everywhere along a coast straight across from its owner\'s land (D9013)', () => {
  // (Middle's land between them is as good as the sea: what is taken has no border with West's.)
  const h = row([{ at: 0, from: 5, to: 9, days: 60 }]), heights = [0.3, 1.2, 2.4, 3.6, 4.8, 5.7];
  for (const d of [12, 20, 30, 40, 50]) {
    const far = heights.map((y) => { const { out } = h.at(d, y); assert.ok(/^W{10}\.{15}W*\.*$/.test(out), `day ${d}, height ${y}: ${out}`); return out.lastIndexOf('W'); });
    assert.ok(far[0] > 24 && Math.max(...far) - Math.min(...far) <= 1, `day ${d}: as far at every height (${far.join(', ')})`);
  }
});

test('the next step behind a longer move: one line, never back, and it arrives', () => {
  const h = row([{ at: 0, from: 2, to: 5, days: 240 }, { at: 90, from: 5, to: 8, days: 60 }]), far = oneLine(h, days(0, 330, 11), 'behind a longer one');
  far.forEach((x, i) => assert.ok(i === 0 || x >= far[i - 1], 'never back'));
  assert.equal(far[far.length - 1], 40, 'all of it West\'s in the end');
  const seen = h.at(150, 3).waits;
  assert.deepEqual(seen, [{ effectId: h.effects[1], note: 'waits long', by: h.effects[0] }], 'told once, with the change it waits for');
});

test('several longer moves with ends of their own, then a chain of next steps', () => {
  const several = row([{ at: 0, from: 2, to: 5, days: 60, low: 0, high: 3 }, { at: 10, from: 2, to: 5, days: 200, low: 3, high: 6 }, { at: 60, from: 5, to: 8, days: 60 }]);
  oneLine(several, days(0, 300, 12), 'behind two');
  const chain = row([{ at: 0, from: 2, to: 4, days: 200 }, { at: 40, from: 4, to: 6, days: 40 }, { at: 80, from: 6, to: 8, days: 40 }, { at: 120, from: 8, to: 10, days: 40 }]), far = oneLine(chain, days(0, 400, 10), 'a chain');
  far.forEach((x, i) => assert.ok(i === 0 || (x >= far[i - 1] && x - far[i - 1] <= 10), 'no jump, and never back'));
  assert.equal(far[far.length - 1], 50);
});

test('moves of one day with unlike lengths: outward from the owner\'s land, whichever was recorded first', () => {
  for (const hand of [true, false]) {
    const a: Step = { at: 0, from: 2, to: 5, days: 240, hand }, b: Step = { at: 0, from: 5, to: 8, days: 60, hand }, c: Step = { at: 0, from: 8, to: 10, days: 120, hand };
    const near = row([a, b, c]), far = row([c, b, a]), D = days(0, 420, 14);
    const one = oneLine(near, D, `${hand ? 'by hand' : 'by their events'}, the nearest first`), two = oneLine(far, D, `${hand ? 'by hand' : 'by their events'}, the farthest first`);
    assert.deepEqual(two, one, 'the same either way');
    assert.equal(one[one.length - 1], 50);
  }
});

test('an expansion of the same day is waited for too, whichever was recorded first', () => {
  for (const order of [0, 1]) {
    const grows: Step = { at: 0, from: 2, to: 5, days: 240, style: 'advance' }, next: Step = { at: 0, from: 5, to: 8, days: 60 };
    const h = row(order ? [next, grows] : [grows, next]);
    for (const d of days(0, 420, 14)) for (const y of [0.5, 3, 5.5]) { const { out } = h.at(d, y); assert.ok(!/\.W/.test(out.slice(24, 27)), `day ${d}, height ${y}: ${out}`); }
    assert.equal(h.at(420, 3).out.lastIndexOf('W'), 39);
  }
});

test('another country taken on the same day keeps its own date, whichever was recorded first; the same country\'s land, and a later day\'s, waits (D9015)', () => {
  for (const order of [0, 1]) {
    const longer: Step = { at: 0, from: 2, to: 6, days: 240 }, far: Step = { at: 0, from: 6, to: 10, days: 60 };
    const h = row(order ? [far, longer] : [longer, far], 6);
    for (const y of [0.5, 3, 5.5]) {
      for (const d of [20, 40]) { const { out, waits } = h.at(d, y); assert.match(out, /^W{10,14}\.{16,20}W+\.+$/, `day ${d}, height ${y}: from the border between the two, by itself: ${out}`); assert.deepEqual(waits, []); }
      assert.match(h.at(61, y).out, /^W{10,16}\.+W{20}\.{20}$/, `height ${y}: all of it on its own date, the longer one still on its way`);
      assert.match(h.at(241, y).out, /^W{50}\.{20}$/);
    }
  }
  // Nothing between them but a day: it waits, as before.
  assert.match(row([{ at: 0, from: 2, to: 6, days: 240 }, { at: 1, from: 6, to: 10, days: 60 }], 6).at(61, 3).out, /^W{10,16}\.+$/);
  assert.match(row([{ at: 0, from: 2, to: 6, days: 240 }, { at: 0, from: 6, to: 10, days: 60 }]).at(61, 3).out, /^W{10,16}\.+$/);
});

test('what goes as one front with land that has to wait goes by itself on another country\'s land; with nothing to wait for the two are one front (D9015)', () => {
  const longer: Step = { at: 0, from: 2, to: 4, days: 200 }, rest: Step = { at: 0, from: 4, to: 6, days: 60 }, far: Step = { at: 0, from: 6, to: 10, days: 60 };
  for (const its of [[longer, rest, far], [far, rest, longer]]) {
    const h = row(its, 6), { out, waits } = h.at(61, 3);
    assert.match(out, /^W{10,14}\.+W{20}\.{20}$/, `the other country's on its own date: ${out}`);
    assert.deepEqual(waits.map((n) => n.effectId), [h.effects[its.indexOf(rest)]], 'the rest of the same country\'s waits');
    assert.match(h.at(300, 3).out, /^W{50}\.{20}$/);
  }
  oneLine(row([{ ...rest, from: 2 }, far], 6), days(0, 60, 5), 'one front over both');
});

test('told to go on its own date, a step does not wait behind a longer one: it goes by itself, and the step behind it as it would (D9017)', () => {
  const longer: Step = { at: 0, from: 2, to: 6, days: 240 }, next: Step = { at: 60, from: 6, to: 10, days: 60 }, after: Step = { at: 130, from: 10, to: 12, days: 30 };
  assert.match(row([longer, next, after]).at(121, 3).out, /^W{10,26}\.+$/, 'by itself it waits');
  const h = row([longer, { ...next, alone: true }, after]);
  assert.match(h.at(90, 3).out, /^W{10,20}\.+W+\.+$/);
  assert.match(h.at(121, 3).out, /^W{10,29}\.+W{20}\.{20}$/, 'arrived on its own date');
  assert.match(h.at(161, 3).out, /^W{10,29}\.+W{30}\.{10}$/, 'and the one behind it on its own');
  assert.deepEqual([90, 121, 161].flatMap((d) => h.at(d, 3).waits), []);
  assert.match(h.at(300, 3).out, /^W{60}\.{10}$/);
});

test('the parts of one front wait together, though only one of them lies behind the longer move', () => {
  // The next step in two changes of one day that go as one front; the longer move lies before the southern one alone.
  const h = row([{ at: 0, from: 2, to: 5, days: 240, low: 0, high: 3 }, { at: 0, from: 2, to: 5, days: 60, low: 3, high: 6 }, { at: 90, from: 5, to: 8, days: 60, low: 3, high: 6 }, { at: 90, from: 5, to: 8, days: 60, low: 0, high: 3 }]);
  oneLine(h, days(0, 330, 11), 'two parts');
  assert.deepEqual(h.at(120, 3).waits.map((n) => n.effectId).sort(), [h.effects[2], h.effects[3]].sort());
});

test('a country that holds nothing, given land in several pieces at once: from the middle of the largest, the others from their coast nearest to it (D9023)', () => {
  const free = (o: { pieces: Array<[number, number]>[]; days?: number[]; holds?: [number, number] }) => {
    const w = new World(), spaceId = cmd.seedProject(w, 'Free').result.spaceId, layerId = w.all('layer')[0].id, engine = new Engine(w);
    const big = cmd.createEntity(w, { type_id: 'polity', name: 'Big' }).result, F = cmd.createEntity(w, { type_id: 'polity', name: 'Free' }).result;
    const box = ([x0, x1]: [number, number]) => ring([[x0, 0], [x1, 0], [x1, 6], [x0, 6]]);
    const paint = (rings: ReturnType<typeof ring>[], value: string, mode: cmd.EditMode, transition: TransitionSpec | null = null) => cmd.paintTerritory(w, engine, { spaceId, layerId, rings, value, snap: 1e-7, mode, transition });
    paint([box([0, 13]), box([16, 18]), box([20, 21])], big, { kind: 'correct', t: START });
    if (o.holds) paint([box(o.holds)], F, { kind: 'correct', t: START });
    const ev = cmd.createEvent(w, { name: 'Free', start: on(0), end: null }).result;
    o.pieces.forEach((its, i) => paint(its.map(box), F, { kind: 'new', eventId: ev, at: on(0) }, { style: 'border', easing: 'linear', inTurn: true, for: { n: o.days?.[i] ?? 100, unit: 'day' } }));
    const arr = w.arrangements.get(spaceId)!, R: any = new MapRenderer(), look = { roughness: 0, terrain: 0 }, lookOf = () => look; // eslint-disable-line @typescript-eslint/no-explicit-any
    /** The stretches of the row that are the free country's on a day. */
    return (day: number): number[][] => {
      const { states, clock } = R.bordersAt(w, engine, spaceId, layerId, on(day), arr, undefined, { eventLooks: new Map(), project: null, own: false, lookOf }), env = R.moveEnv(arr, engine, spaceId, layerId, clock, lookOf), out: number[][] = [];
      let was = false;
      for (let x = 0.05; x < 22; x += 0.1) {
        const f = arr.locate(lonLatToVec(x, 3)), st = states.get(f);
        let mine = (st?.value ?? null) === F;
        if (mine && st.transition) { const m = env.moves.moveAt(st.assignment, f, true), fd = R.moveField(arr, env, m, st.assignment, st.transition.spec, look, 72, 0); mine = !!fd && levelAt(fd, x, 3) <= st.transition.progress; }
        if (mine) { if (was) out[out.length - 1][1] = x; else out.push([x, x]); }
        was = mine;
      }
      return out;
    };
  };
  const near = (a: number, b: number, by: number, what: string) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} and ${b}`);
  // The mainland (4 to 10, a square) from its middle, an island (16 to 18) from the side of the mainland.
  const isle = free({ pieces: [[[4, 10], [16, 18]]] })(30);
  assert.equal(isle.length, 2, `the two pieces, each one stretch: ${JSON.stringify(isle)}`);
  near((isle[0][0] + isle[0][1]) / 2, 7, 0.6, 'the mainland from its middle');
  near(isle[1][0], 16, 0.2, 'the island from the side of the mainland'); assert.ok(isle[1][1] < 17.6);
  // Farther islands too: from the mainland, not from one another.
  const three = free({ pieces: [[[4, 10], [16, 18], [20, 21]]] })(30);
  near(three[1][0], 16, 0.2, 'the nearer island'); near(three[2][0], 20, 0.2, 'the farther island');
  // Given by two changes of the day that touch: one front from the middle of both; the shorter first and by itself, the longer one goes on from it.
  const two = free({ pieces: [[[4, 7]], [[7, 10]]] })(30);
  assert.equal(two.length, 1); near((two[0][0] + two[0][1]) / 2, 7, 0.6, 'two changes, one front');
  const unlike = free({ pieces: [[[4, 10]], [[10, 13]]], days: [40, 100] });
  near((unlike(10)[0][0] + unlike(10)[0][1]) / 2, 7, 0.6, 'the first from its own middle');
  assert.equal(unlike(60).length, 1); near(unlike(60)[0][0], 4, 0.2, 'the second goes on from it'); assert.ok(unlike(60)[0][1] > 10.5 && unlike(60)[0][1] < 12.9);
  // With land of its own elsewhere it comes from there, as before.
  const held = free({ pieces: [[[4, 10], [16, 18]]], holds: [20, 21] })(30);
  near(held[0][1], 10, 0.2, 'the mainland from the side of its own land'); near(held[1][1], 18, 0.2, 'the island too');
});
