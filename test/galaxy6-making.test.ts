// Look 6 of the galaxies (D3009): what a galaxy is made by and from: its numbers, its flows, its foundation, its births.
// (What the graphics card makes of them is set against the study's kit in docs/research/galaxy-look/b1.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newDesign, type GalaxyDesign } from '../src/space/galaxy-design.ts';
import { applyStart, startById } from '../src/space/galaxy-starts.ts';
import { birthsOf, type BirthGround, type Clusters6, expected, type GasMap, groupBorn, PAST_AGES } from '../src/space/galaxy6-births.ts';
import { doJobs, type MakeJob } from '../src/space/galaxy6-card.ts';
import { TABLE_N, flowsOf, warmLaw } from '../src/space/galaxy6-flow.ts';
import { GROUND, foundation6 } from '../src/space/galaxy6-foundation.ts';
import { clusterLight, faintestYoung } from '../src/space/galaxy6-light.ts';
import { pn } from '../src/space/galaxy6-lots.ts';
import { cloudWidths } from '../src/space/galaxy6-make.ts';
import { dials6, milkyWayPlan, studioPlan } from '../src/space/galaxy6-plan.ts';
import { EXT, type Make6, settings6 } from '../src/space/galaxy6-settings.ts';

const start = (name: string): GalaxyDesign => { const s = startById(name)!, v = s.values; return applyStart(newDesign({ radiusLy: v.size!, bar: !!v.bar, arms: v.arms!, pitch: 14, seed: v.seed!, systems: 0 } as Parameters<typeof newDesign>[0], 1), s); };
const near = (a: number, b: number, off: number, what: string): void => assert.ok(Math.abs(a - b) <= off * Math.max(Math.abs(b), 1e-9), `${what}: ${a} against ${b}`);

test('the numbers of the five galaxies of the study are those of its kit', () => {
  // (the laws of the kinds alone: a studio galaxy's own shape is laid over them, D3020, galaxy6-dials.test.ts)
  // (docs/research/galaxy-look/kit5/kinds8.py, as its accepted pictures were made; but the richest group of clusters forty times as rich, D3013; the births left to chance more unequally, more gas lifted, and the lens-shaped one's ring torn into arcs, D3018; the ragged one, by its size, with few great complexes, D3022, and with regions of its own, more gas in it that shines and a thicker sheet, D3024, a sheet as deep as its young stars, D3030)
  const of = (s: Make6): number[] => [s.unit, s.births.clusters, s.births.uneven, s.births.most, s.births.from, s.gas.atSun, s.gas.swirl, s.gas.floor, s.arms.bits, s.arms.spurs, s.dust.kappa, s.glow.reach, s.glow.ref, s.glow.gain, s.flow.strain, s.light.mid, s.light.ballN, s.light.bulge * 0.12, s.sheet.warm, s.sheet.tall, s.lifted.share];
  const kit: Record<string, number[]> = {
    'milky-way': [0.83334, 972230, 2, 4000, 3.5, 8, 6, 0.75, 46, 16, 0.15, 0.0072, 19.654, 0.058962, 5, 1, 2, 0.12, 0.054, 2, 0.65],
    m51: [0.63334, 761440, 2, 3539.9, 2.5713, 8.7652, 6, 0.75, 46, 16, 0.15, 0.0094737, 16.052, 0.048155, 5, 1.2004, 1.7429, 0.095095, 0.071052, 2.6, 0.65],
    fleecy: [0.46667, 152450, 0.955, 1583.9, 2.124, 6.498, 13.6, 0.845, 264, 0, 0.15, 0.012857, 14.42, 0.043259, 5, 0.65975, 1.4, 0.060515, 0.081, 2.6, 0.65],
    lens: [0.5, 18983, 2, 558.9, 2, 0.25, 4, 0.12, 0, 0, 0.15, 0.012, 49.547, 0.14864, 2.5, 0.17401, 3.5, 0.38902, 0.03, 2.6, 0.13],
    ragged: [0.16667, 97552, 1.181, 1267.1, -4, 10.542, 0, 0.75, 44, 0, 0.057646, 0.036, 9.474, 0.060661, 0.3, 0.58578, 1, 0.018154, 0.50301, 2.6, 0.9],
  };
  for (const [name, k] of Object.entries(kit)) of(name === 'milky-way' ? milkyWayPlan().s : settings6({ ...dials6(start(name)), shape: undefined })).forEach((v, i) => near(v, k[i], 0.004, `${name}, number ${i}`));
});

test('the star birth dial counts against what the kind works out', () => {
  const d = start('m51'), more = { ...d, dials: { ...d.dials, birth: (d.dials.birth ?? 1) * 2 } };
  near(dials6(more).birth!, 2 * dials6(d).birth!, 1e-9, 'twice the births');
  assert.ok(studioPlan(more).s.births.clusters > studioPlan(d).s.births.clusters);
});

test('a studio galaxy\'s courses are whole, inside the map, and go with its arms', () => {
  for (const name of ['m51', 'fleecy', 'lens', 'ragged']) {
    const { courses } = studioPlan(start(name));
    if (name === 'lens') assert.equal(courses.length, 0); else assert.ok(courses.length > 40, name);
    for (const c of courses) for (let i = 0; i < c.n; i++) assert.ok(Math.hypot(c.x[i], c.y[i]) < 24 && c.gas[i] >= 0 && c.gas[i] < 20 && c.old[i] >= 0 && c.lane[i] >= 0 && c.lane[i] <= 1, name);
  }
  const { courses } = milkyWayPlan(); assert.equal(courses.length, 81); assert.ok(courses.every((c) => c.x.every(Number.isFinite) && c.gas.every(Number.isFinite)));
});

test('a finer picture adds smaller flows and leaves the large ones what they are', () => {
  const l = milkyWayPlan().s.flow, a = flowsOf(l, 40 / 1024, 7), b = flowsOf(l, 40 / 3072, 7);
  assert.ok(b.L.length > a.L.length);
  a.L.forEach((x, i) => { assert.equal(x, b.L[i]); assert.deepEqual(a.rot[i], b.rot[i]); assert.deepEqual(a.off[i], b.off[i]); });
  assert.deepEqual(a.table, b.table.slice(0, a.L.length * TABLE_N * 4)); assert.ok(b.table.every(Number.isFinite));
  // older gas: the flows that live shorter were others, the long-lived the same
  const old = flowsOf(l, 40 / 1024, 7, PAST_AGES[3], 4), turned = old.off.map((o, i) => o.some((v, k) => v !== a.off[i][k])); assert.ok(turned[turned.length - 1] && !turned[0]);
  assert.ok(flowsOf(warmLaw(l, 0.2), 40 / 1536, 7, 0, 0, 0.12).L.every((x) => x >= 0.12));
});

test('beside the bar the dust lies in threads, with clean ground between them (D3019)', () => {
  const { s, courses } = milkyWayPlan(), bay = (g: Float32Array): number[] => {          // (the gas beside the bar, between a third and four fifths of its half length from the middle, more than half a right angle off it)
    const out: number[] = [], c = Math.cos(s.bar.angle), e = Math.sin(s.bar.angle);
    for (let i = 0; i < GROUND * GROUND; i++) { const x = (((i % GROUND) + 0.5) / GROUND) * 40 - 20, y = ((Math.floor(i / GROUND) + 0.5) / GROUND) * 40 - 20, r = Math.hypot(x, y) / s.bar.half; if (r > 0.33 && r < 0.8 && Math.abs(c * x + e * y) < Math.abs(c * y - e * x)) out.push(g[i * 4]); }
    return out.sort((a, b) => a - b);
  };
  const now = bay(foundation6(s, courses).plan), none = bay(foundation6({ ...s, gas: { ...s.gas, bayThreads: 0 } }, courses).plan), at = (a: number[], q: number): number => a[Math.floor(q * (a.length - 1))];
  assert.ok(at(now, 0.95) > 3 * at(none, 0.95) && at(now, 0.95) > 4 * at(now, 0.3), `threads: ${at(now, 0.95)} against ${at(none, 0.95)} without, ${at(now, 0.3)} between them`);
  assert.ok(at(now, 0.25) < 1.8 && at(now, 0.95) > 5 * at(now, 0.5), `the ground: ${at(now, 0.25)}, the middle ${at(now, 0.5)}`);
});
test('the default Milky Way\'s foundation is whole, and as much as when its lot was chosen', () => {
  const { s, courses } = milkyWayPlan(), f = foundation6(s, courses), m = (a: Float32Array, c: number): number => { let t = 0; for (let i = c; i < a.length; i += 4) t += a[i]; return t / (GROUND * GROUND); };
  for (const a of [f.plan, f.sheet, f.more, f.lights, f.bends]) assert.ok(a.every(Number.isFinite));
  // (gas in Suns a square parsec over the whole map, and where stars may be born. The kit's own draw had 2.303 and 0.1965, the same lot of ours 2.326 and 0.191; the lot chosen since, D3012, has a sixth less gas; the bays beside the bar swept clean, D3018, a hundredth less again; threads of dust on their way through them, D3019, a twentieth more)
  near(m(f.plan, 0), 2.032, 0.02, 'gas'); near(m(f.more, 2), 0.189, 0.02, 'where stars may be born');
  for (let i = 0; i < f.plan.length; i += 4) assert.ok(f.plan[i] >= 0 && f.sheet[i + 1] > 0 && f.sheet[i + 3] > 0);
});

/** A small ground of its own: gas in rings and lumps, stars born everywhere but in the middle. */
const small = (n: number, change: (x: number, y: number) => number): { g: BirthGround; now: GasMap; past: GasMap[] } => {
  const map = (f: (x: number, y: number) => number): Float32Array => Float32Array.from({ length: n * n }, (_, c) => f((((c % n) + 0.5) / n) * 2 * EXT - EXT, ((Math.floor(c / n) + 0.5) / n) * 2 * EXT - EXT)), none = new Float32Array(n * n);
  const gas = (k: number): GasMap => ({ n, a: map((x, y) => { const r = Math.hypot(x, y); return r < 16 ? 6 * Math.exp(-r / 8) * Math.max(1 + pn(x, y, k, 5), 0.05) * change(x, y) : 0; }) });
  return { g: { n, may: map((x, y) => (Math.hypot(x, y) > 3 ? 1 : 0)), height: none, uneven: () => map((x, y) => pn(x / 3, y / 3, 2, 9)), wander: () => none }, now: gas(0), past: PAST_AGES.map((_, i) => gas(i + 1)) };
};
test('a dial changed a little moves few clusters', () => {
  const s = milkyWayPlan().s; s.births.clusters = 30000;
  const run = (change: (x: number, y: number) => number): Clusters6 => { const t = small(128, change); return birthsOf(s, t.g, t.now, t.past); };
  const a = run(() => 1), again = run(() => 1), b = run((x) => 1 + 0.02 * Math.sin(x));
  assert.deepEqual(a.x, again.x); near(a.n, 30000, 0.05, 'how many');
  for (let i = 0; i < a.n; i++) { assert.ok(a.key[i] >= 0 && a.mass[i] >= 1 && a.mass[i] <= 300.01 && a.age[i] > 0 && a.age[i] <= 300); assert.equal(a.age[i] < 30, i < a.young); }
  const at = new Map<number, number>(); for (let i = 0; i < a.n; i++) at.set(a.key[i], i);
  let same = 0; for (let i = 0; i < b.n; i++) { const q = at.get(b.key[i]); if (q !== undefined && Math.hypot(a.x[q] - b.x[i], a.y[q] - b.y[i]) < 0.02) same++; }
  assert.ok(same / b.n > 0.97, `${((100 * same) / b.n).toFixed(1)} % stay where they were`);
});

test('chance alone heaps the young of a studio galaxy up as it falls, those too old to be seen one by one no more than sevenfold', () => {
  const s = milkyWayPlan().s, t = small(128, () => 1), one = 128 * 70 + 100, g = { ...t.g, uneven: () => new Float32Array(128 * 128).map((_, c) => (c === one ? 2 : 0)) }, plain = { ...t.g, uneven: () => new Float32Array(128 * 128) };
  const heaped = (group: number): number => { const a = expected(s, g, t.now, group), b = expected(s, plain, t.now, group), far = 128 * 60 + 90; return a[one] / b[one] / (a[far] / b[far]); };
  const free = [0, 5, 9].map(heaped); assert.ok(free.every((v, i) => v > [40, 20, 9][i]), `by lot ${free}`);
  s.births.mixed = 35; const now = [0, 4, 5, 9].map(heaped); near(now[0], free[0], 1e-9, 'the youngest'); assert.ok(now[1] > 20 && now[2] < Math.exp(2) && now[2] > 4 && now[3] < now[2] && now[3] > 3, `mixed ${now}`);
  assert.equal(milkyWayPlan().s.births.mixed, undefined, 'the default Milky Way stays as it is');
});

test('what is born by the ends of a long bar goes round with it, and is drawn out along its way as it grows old', () => {
  const s = milkyWayPlan().s, t = small(128, () => 1), spot = t.now.a.map((_, c) => (Math.hypot(((c % 128) + 0.5) / 3.2 - 20 - 7.5, (Math.floor(c / 128) + 0.5) / 3.2 - 20) < 0.5 ? 5 : 0)); s.births.clusters = 30000; s.births.bound = [7, 1];
  const lie = (group: number): [number, number, number] => { const g = groupBorn(s, t.g, { n: 128, a: spot }, group), m = (a: Float32Array): number => a.reduce((x, v) => x + v, 0) / g.n, y = m(g.y), wide = (a: Float32Array, at: number): number => Math.sqrt(a.reduce((x, v) => x + (v - at) ** 2, 0) / g.n); return [y, wide(g.y, y), wide(g.x, m(g.x))]; };
  const young = lie(1), old = lie(9); assert.ok(Math.abs(young[0]) < 0.3 && Math.abs(old[0]) < 0.5, `where they were born ${young[0]} ${old[0]}`); assert.ok(old[1] > 2 * young[1] && old[1] > 1.5 * old[2] && old[1] < 2.5, `along ${young[1]} ${old[1]}, across ${old[2]}`);
});

test('a cluster\'s light fades with age, and the fainter the stars drawn the more of it they hold', () => {
  const a = clusterLight(-2), b = clusterLight(1);
  assert.ok(a.total[0] > 10 * a.total[a.total.length - 1]);
  a.drawn.forEach((v, i) => assert.ok(v >= 0 && v <= b.drawn[i] + 1e-9 && b.drawn[i] <= b.total[i] + 1e-9));
  assert.equal(faintestYoung(30), -2); assert.ok(faintestYoung(3) > 1);
});

test('a wider cloud is known to be wider, a faint skirt is none', () => {
  const s = milkyWayPlan().s, n = 384, at = (x: number, y: number): number => Math.floor(((y + EXT) / (2 * EXT)) * n) * n + Math.floor(((x + EXT) / (2 * EXT)) * n);
  const glow = Float32Array.from({ length: n * n }, (_, c) => { const x = (((c % n) + 0.5) / n) * 2 * EXT - EXT, y = ((Math.floor(c / n) + 0.5) / n) * 2 * EXT - EXT, bell = (u: number, v: number, w: number): number => Math.exp(-0.5 * ((x - u) ** 2 + (y - v) ** 2) / w ** 2); return bell(-8, 0, 0.12) + bell(8, 0, 0.3) + 1e-5 * bell(0, 8, 1); });
  const w = cloudWidths(s, glow, n);
  assert.ok(w[at(8, 0)] > 1.2 * w[at(-8, 0)] && w[at(-8, 0)] > 0.03 && w[at(8, 0)] <= 0.16 / s.unit + 1e-6, `${w[at(-8, 0)]} ${w[at(8, 0)]}`);
  assert.ok(w[at(0, 8)] < 0.01);
});

test('the work comes in slices that fit, each piece done once and in order, and waits when it must', () => {
  const did: string[] = []; let came = false;
  const job = (name: string, units: number, step: number, ready?: () => boolean): MakeJob<'a' | 'b'> => ({ kind: name === 'c' ? 'b' : 'a', units, step, weight: 1, draw: (from, n) => { did.push(`${name}${from}+${n}`); }, ...(ready ? { ready } : {}) });
  const jobs = [job('a', 10, 2), job('b', 3, 1), job('c', 5, 5, () => came)], at = { n: 0 }, unit = (): number => 1;
  const parts = doJobs(jobs, at, 6, unit); assert.deepEqual(did, ['a0+6']); assert.deepEqual(parts, [{ kind: 'a', est: 6, units: 6 }]);
  doJobs(jobs, at, 6, unit); assert.deepEqual(did, ['a0+6', 'a6+4', 'b0+2']);
  doJobs(jobs, at, 6, unit); assert.deepEqual(did.slice(3), ['b2+1']); assert.deepEqual(doJobs(jobs, at, 6, unit), []);
  came = true; assert.equal(doJobs(jobs, at, 1, unit)[0].kind, 'b'); assert.equal(did[4], 'c0+5'); assert.equal(jobs.length, 0);
});
