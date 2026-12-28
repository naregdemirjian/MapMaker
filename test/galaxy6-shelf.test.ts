// Look 6 (D3030): finished galaxies kept on this computer (src/space/galaxy6-shelf.ts, galaxy6-shelved.ts): what is taken apart
// goes together again; a galaxy half laid is none; of too many the ones not looked at for longest go; and what a galaxy is
// worked out by has not changed without its number.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type Entry6, MADE, nameOnShelf, partsOf, Shelf6, type Store6 } from '../src/space/galaxy6-shelf.ts';
import { stripsOf, takenApart, together } from '../src/space/galaxy6-shelved.ts';
import { keyOf } from '../src/planet/state/hash.ts';
import { newDesign } from '../src/space/galaxy-design.ts';
import { applyStart, startById } from '../src/space/galaxy-starts.ts';
import { Card6, doJobs, type MakeJob, type Pic, type Program, type Value } from '../src/space/galaxy6-card.ts';
import { type Born6, WHOLE } from '../src/space/galaxy6-make.ts';
import { longLens } from '../src/space/galaxy6-photo.ts';
import { milkyWayPlan, studioPlan } from '../src/space/galaxy6-plan.ts';
import { Galaxy6, type Ready6 } from '../src/space/galaxy6-ready.ts';
import { askGround } from '../src/space/galaxy6-view-work.ts';

/** A store in memory. */
function memory(): Store6 & { all: Map<string, unknown> } {
  const all = new Map<string, unknown>();
  return { all, get: async (n) => all.get(n), put: async (n, v) => { all.set(n, v); }, names: async () => [...all.keys()], drop: async (b) => { for (const n of [...all.keys()]) if (n.startsWith(b)) all.delete(n); } };
}
const entry = (seen: number, made = MADE): Entry6 => ({ made, seen, bytes: 1, how: {}, pics: [], lists: 1 });

test('a galaxy taken apart goes together again: its plain numbers, its lists and its pictures, each once', () => {
  const pic = { tex: {}, w: 4 } as never, list = new Float32Array([1, 2]), other = new Uint32Array([3]);
  const what = { made: { gas: pic, half: 3.5, warp: [1, 2, 3], births: { list, keys: other, mine: { recent: list } }, close: null, none: undefined, on: true }, wide: { half: pic, pieces: [{ x: 1, y: 2 }] } }, pics: never[] = [], lists: never[] = [];
  const how = takenApart(what, pics, lists); assert.deepEqual([pics.length, lists.length], [1, 2]); assert.deepEqual(JSON.parse(JSON.stringify(how)), how, 'plain numbers alone are left');
  const { none: _, ...made } = what.made, back = together(how, pics, lists) as typeof what; assert.deepEqual(back, { ...what, made }); assert.equal(back.made.gas, pic); assert.equal(back.made.births.mine.recent, list);
});

test('a picture lies there in parts that cover every row of every layer once', () => {
  for (const p of [{ h: 3072, deep: 0, rows: 170 }, { h: 514, deep: 32, rows: 1020 }, { h: 7, deep: 2, rows: 3 }]) {
    const s = stripsOf(p), rows = new Set(s.flatMap((x) => Array.from({ length: x.rows }, (_, i) => `${x.layer}/${x.from + i}`))); assert.equal(rows.size, p.h * Math.max(p.deep, 1)); assert.equal(s.reduce((a, x) => a + x.rows, 0), rows.size);
  }
});

test('what lies there is read once; a galaxy half laid, or worked out another way by now, is cleared away', async () => {
  const store = memory(), at = (n: string): string => `is/${n}`; store.all.set(at('a'), entry(5)); store.all.set(`${partsOf('a')}l0`, 1); store.all.set(at('old'), entry(6, MADE - 1)); store.all.set(`${partsOf('old')}l0`, 1); store.all.set(`${partsOf('half')}l0`, 1); store.all.set(`${partsOf('half')}p0.0.0`, 1);
  const s = new Shelf6(store); assert.equal(s.at('a'), null, 'not known yet'); assert.ok(!s.told); await s.look(); assert.ok(s.told && s.at('a')); assert.equal(s.at('old'), null); assert.deepEqual([...store.all.keys()].sort(), [at('a'), `${partsOf('a')}l0`].sort());
});

test('of too many the ones not looked at for longest go; one that is taken counts as looked at', async () => {
  const store = memory(), s = new Shelf6(store, 2); await s.look();
  for (const [n, t] of [['a', 1], ['b', 2]] as const) { await store.put(`${partsOf(n)}l0`, 1); await s.note(n, entry(t)); }
  s.took('a'); await store.put(`${partsOf('c')}l0`, 1); await s.note('c', entry(Date.now() + 5)); assert.deepEqual(['a', 'b', 'c'].map((n) => !!s.at(n)), [true, false, true]); assert.ok(![...store.all.keys()].some((n) => n.includes('/b')), 'nothing of it is left');
  await s.drop('a'); assert.equal(s.at('a'), null);
});

test('a store that fails or never answers keeps nothing, and holds no galaxy up', async () => {
  const bad = new Shelf6({ ...memory(), names: async () => { throw new Error('a private window'); } }); await bad.look(); assert.ok(bad.told); assert.equal(bad.at('a'), null);
  const slow = new Shelf6({ ...memory(), names: () => new Promise<string[]>(() => {}) }), t = performance.now(); await slow.look(40); assert.ok(slow.told && performance.now() - t < 1000);
  // (one that answers late: no galaxy waits, and from then on it is known what lies there)
  const store = memory(); store.all.set('is/a', entry(1)); const late = new Shelf6({ ...store, names: () => new Promise<string[]>((then) => { setTimeout(() => then([...store.all.keys()]), 80); }) });
  await late.look(20); assert.equal(late.at('a'), null); await new Promise((then) => { setTimeout(then, 150); }); assert.ok(late.at('a'));
});

test('the name says which galaxy it is and how finely it is made', () => {
  const fine = { gas: 3072, lights: 1536 }; assert.equal(nameOnShelf('a', fine), nameOnShelf('a', { lights: 1536, gas: 3072 })); assert.notEqual(nameOnShelf('a', fine), nameOnShelf('b', fine)); assert.notEqual(nameOnShelf('a', fine), nameOnShelf('a', { ...fine, gas: 1536 }));
});

/** A graphics card that draws nothing and writes down what it is asked for: every program, every number given to one, the size and kind of every picture. What is brought back from it is a pattern. */
class Told6 extends Card6 {
  asked: unknown[] = [];
  constructor() {
    const says: Record<string, (...a: unknown[]) => unknown> = { isContextLost: () => false, getError: () => 0, getExtension: () => ({}), getParameter: () => 16384, checkFramebufferStatus: () => 'FRAMEBUFFER_COMPLETE', getSyncParameter: () => 'SIGNALED' };
    super(new Proxy({}, { get: (_, k) => { const n = String(k); return /^[A-Z][A-Z0-9_]*$/.test(n) ? n : says[n] ?? (n.startsWith('create') || n === 'fenceSync' ? () => ({}) : () => undefined); } }) as unknown as WebGL2RenderingContext);
  }
  override ahead(): boolean { return true; }
  override program(vs: string, fs: string): Program { this.asked.push(keyOf([vs, fs])); return { p: {}, u: new Map() }; }
  override use(_: Program, values: Record<string, Value>): void { this.asked.push(Object.entries(values).map(([k, v]) => [k, typeof v === 'object' ? ('tex' in v ? sizeOf(v) : rough(v)) : typeof v === 'number' ? five(v) : v])); }
  override into(p: Pic, layer = 0): void { this.asked.push([sizeOf(p), layer]); }
  override back(p: Pic, then: (a: Float32Array) => void, from = 0, rows = p.h): MakeJob<'cells'>[] { return [this.once(() => then(Float32Array.from({ length: p.w * rows * 4 }, (_, i) => 1 + Math.sin((i + from) * 0.37) * Math.cos(i * 0.011))))]; }
}
// (to five digits, long lists by their sums: other processors round the last bits of a sine another way)
const five = (v: number): number => (Number.isFinite(v) ? Number(v.toPrecision(5)) : 0), sizeOf = (p: Pic): string => `${p.w} ${p.h} ${p.deep} ${p.format} ${p.smooth}`;
const rough = (a: ArrayLike<number>): number[] => { if (a.length < 40) return Array.from(a, five); let sum = 0, most = 0; for (let i = 0; i < a.length; i++) { sum += Math.abs(a[i]); most = Math.max(most, a[i]); } return [a.length, five(sum), five(most)]; };

test('what a finished galaxy is worked out by is what it was when MADE was given its number', async () => {
  const base = newDesign({ seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true }, 1), fine = { ground: 128, gas: 192, warm: 96, past: 96, lights: 96, pieces: 4, wides: true }, found: Record<string, unknown> = { made: MADE, fine: JSON.stringify(WHOLE) };
  for (const id of ['', 'm51', 'ngc1300', 'ragged']) {
    const plan = id ? studioPlan(applyStart(base, startById(id)!)) : milkyWayPlan(), card = new Told6(), g = new Galaxy6(card, id, plan, { draft: fine, whole: fine }, false, false, 'whole'); plan.s.births.clusters = 4000;
    for (let n = 0; n < 4000 && !g.whole; n++) { g.work(1e9, () => 1e-9); await new Promise((r) => { setImmediate(r); }); } assert.ok(g.whole && g.now?.near, g.waits);
    // (and what a whole view's finer pieces are laid by: all of their gas, then the first of them)
    const eye = longLens(28, -60, 0.45, 1258, 830, [0, 0, 0]);
    for (const _ of [0, 1]) { const more: NonNullable<ReturnType<Ready6['nearer']>> = g.now.nearer(eye)!, { list, at } = more; for (let n = 0; n < 4000 && list.length; n++) { doJobs(list, at, 1e9, () => 1e-9); await new Promise((r) => { setImmediate(r); }); } assert.equal(list.length, 0); }
    const f = await askGround(plan.s, plan.courses, fine.ground), born = (g.now as unknown as { making: { made: { births: Born6 } } }).making.made.births;          // (D3034: the clusters go to the card as lists, which no program is asked with: a change in them went by unseen)
    found[id || 'milky way'] = [card.asked.length, keyOf(card.asked), keyOf([f.plan, f.sheet, f.more, f.lights, f.bends].map(rough)), keyOf([born.n, born.young, five(born.born), rough(born.list)])]; g.free();
  }
  assert.deepEqual(found, PINNED, 'galaxies kept on a computer would stay as they were made before: raise MADE in galaxy6-shelf.ts (but not where they were proved the same to the last bit), then pin what is found now');
});
/** What it was when MADE was last raised. */
const PINNED = {
  made: 3, fine: '{"ground":1024,"gas":3072,"warm":1536,"past":1024,"lights":1536,"pieces":32,"wides":true}',
  'milky way': [195, '4ce471a747fc74c37911c7e1c5d40dc8', '7d0be5bc33d561205b9d72125be8298f', '682528b2a4e0ba34daed29a2bc6e86f4'], m51: [195, '3916eeaaae741531f82700e4591c63af', '0d7d17ddf7afd430a2e6a1d0a40da3aa', '91ddb864c5ab7ee8d4379eac187abb9f'],
  ngc1300: [195, 'e640d1bfe53cc2cfd5c992641b8733a3', 'e3b33541584479b350c11d0c65b3f4ca', '494aeb28eb9ce1cb8bbb627d6872c81a'], ragged: [195, '06164c52178ccb6e3f046e4dcb9dc2ee', 'e09928d99b23219e33a5938dcd09f2de', 'f5a227567bb6ab6b426b9a0c6958b72e'],
};
