// Look 6 while the camera moves (D3031): what holds the marks of docs/research/galaxy-look/b9/README.md without a graphics card. Every place of space, the bulge's and the dust's above the plane too, is taken over to where the
// camera of now has it; the rays of so many frames meet every pixel once; the pace a card gets, against pretended cards; the lists the stars are drawn from; the net a picture follows the camera on where no frame can be its own.
// (The same on pictures: e2e/galaxy-studio.e2e.ts, part `moving`; docs/research/galaxy-look/b9.)
import test from 'node:test';
import assert from 'node:assert/strict';
import type { Card6, Pic } from '../src/space/galaxy6-card.ts';
import { changed, STARS_VS, TOLD_FS } from '../src/space/galaxy6-live-glsl.ts';
import { aheadOf, backTo, CARRY, fewOf, turnsOf } from '../src/space/galaxy6-live.ts';
import { AIM_MS, type By6, costOf, PACES, Pacer6, Way6 } from '../src/space/galaxy6-live-pace.ts';
import { classesTo, List6, NONE } from '../src/space/galaxy6-live-stars.ts';
import { allOf, between6, cellsOf, hasAll, netPrograms, orderOf, sameView, within } from '../src/space/galaxy6-net.ts';
import { type Eye6, longLens, middleOf, perPixel, showsLifted, type V3 } from '../src/space/galaxy6-photo.ts';
import { milkyWayPlan } from '../src/space/galaxy6-plan.ts';
import { RADIUS } from '../src/space/galaxy6-settings.ts';
import { eyeAt, eyeMoved, follows, placeIn } from '../src/space/galaxy6-view-eye.ts';

const W = 1916, H = 1118, view = (lat: number, lon: number, zoom = 0): Eye6 => longLens(lat, lon, zoom, W, H);
/** Places the eye follows: the disc's, some way out; the bulge's and the dust's over and under it. */
const PLACES: V3[] = [[0, 0, 0], [8, -5, 0], [-12, 9, 0], [0.6, 0.4, 1.9], [-1.1, 0.7, -1.4], [5, 5, 0.6], [-7, 2, -0.5], [14, -3, 0.35]];
/** As the programs do it (`back`, galaxy6-live-glsl.ts; NET_VS): where what a pixel shows, so deep, lies in another picture. */
function carried(now: Eye6, was: Eye6, [x, y]: readonly [number, number], q: number): [number, number] {
  const v = backTo(now, was) as Record<string, number & number[]>, k = (v.u_distance + q) / v.u_focal, a = [k * (x - v.u_middle[0]), k * (y - v.u_middle[1]), q], p = [0, 1, 2].map((r) => a[0] * v.u_turn[r] + a[1] * v.u_turn[3 + r] + a[2] * v.u_turn[6 + r] + v.u_moved[r]), s = v.u_wasFocal / (v.u_wasDistance + p[2]);
  return [v.u_wasMiddle[0] + s * p[0], v.u_wasMiddle[1] + s * p[1]];
}
/** A card that only gives out room and takes it back. */
function pretended(): { card: Card6; held: Set<unknown> } { const held = new Set<unknown>(), card = { gl: {}, pic: (w: number, h: number) => { const p = { w, h }; held.add(p); return p as unknown as Pic; }, free: (...ps: unknown[]) => { for (const p of ps) held.delete(p); } }; return { card: card as unknown as Card6, held }; }
const deepOf = (e: Eye6, p: V3): number => p.reduce((a, v, i) => a + (v - e.target[i]) * e.forward[i], 0);

test('the bulge and the dust above the plane lie where the camera has them, whichever way it went: turned, tilted to the side, moved, nearer', () => {
  const pairs: Array<[Eye6, Eye6]> = [[view(50, 0), view(50, -18)], [view(50, 0), view(12, 9)], [view(3, 0), view(3, 40)], [view(28, 10, 1), view(31, -4, 2.4)], [eyeMoved(view(20, 0, 2), 300, -120), view(24, 7, 1.7)]];
  for (const [now, was] of pairs) for (const p of PLACES) {
    const [x, y] = placeIn(now, p), [a, b] = placeIn(was, p), [u, v] = carried(now, was, [x, y], deepOf(now, p)); assert.ok(Math.hypot(u - a, v - b) < 1e-6 * Math.max(1, Math.hypot(a, b)), `${p} lies ${Math.hypot(u - a, v - b)} px off`);
  }
  // (laid as a sheet, as before this step, the bulge's top lay so far off after a turn down of 38 degrees: some seventy pixels)
  const [now, was] = pairs[1], [x, y] = placeIn(now, PLACES[3]), m = follows(now, was)!, [a, b, c] = [0, 1, 2].map((r) => m[r] * x + m[3 + r] * y + m[6 + r]), [u, v] = placeIn(was, PLACES[3]); assert.ok(Math.hypot((a / c) * was.width - u, (b / c) * was.height - v) > 40);
});

test('a frame\'s rays go through the middles of its pixels, and those of a few frames through every pixel once', () => {
  for (const by of [...PACES.flatMap((p) => [p.above, p.side]), [1, 1] as By6]) {
    const turns = turnsOf(by); assert.equal(turns.length, by[0] * by[1]); assert.equal(new Set(turns.map(String)).size, turns.length); for (const [x, y] of turns) assert.ok(x >= 0 && y >= 0 && x < by[0] && y < by[1]);
    for (const e of [view(50, 20), { ...view(4, 20), part: { x: 0, y: 0, w: 2100, h: 1000 } }]) for (const turn of turns.slice(0, 3)) {
      const few = fewOf(e, by, turn), [mx, my] = middleOf(e), [ax, ay] = middleOf(few); assert.ok(few.width * by[0] >= W && few.height * by[1] >= H);
      for (const [i, j] of [[0, 0], [7, 3], [few.width - 1, few.height - 1]]) for (let c = 0; c < 3; c++) {
        const ray = (i + 0.5 - ax) * few.right[c] + (j + 0.5 - ay) * few.up[c], pixel = (i * by[0] + turn[0] + 0.5 - mx) * e.right[c] + (j * by[1] + turn[1] + 0.5 - my) * e.up[c]; assert.ok(Math.abs(ray - pixel) < 1e-6);
      }
    }
  }
  // (each far from the one before: the eye sees no row of them grow)
  const four = turnsOf([4, 4]); for (let i = 1; i < 16; i++) { const [x, y] = [0, 1].map((c) => { const d = Math.abs(four[i][c] - four[i - 1][c]); return Math.min(d, 4 - d); }); assert.ok(Math.hypot(x, y) >= Math.SQRT2 - 1e-9); }
  assert.deepEqual(CARRY.within, [0.4, 2.5]);
});

test('a program changed in some places: each stands in it once, or it is not the program these were written for', () => {
  assert.equal(changed('a b c', ['b', 'd'], ['c', 'e']), 'a d e'); assert.throws(() => changed('a b c', ['x', 'y'])); assert.throws(() => changed('a b b', ['b', 'c']));
  // (and no program of a moving view or of the net asks for more than the 16 pictures every card has: D437)
  const all = [...aheadOf(milkyWayPlan().s), ...netPrograms()]; assert.ok(all.length > 20);
  for (const [vs, fs] of all) for (const text of [vs, fs]) assert.ok(new Set([...text.matchAll(/uniform\s+(?:highp\s+|mediump\s+|lowp\s+)?[iu]?sampler\w+\s+([^;]+);/g)].flatMap((m) => m[1].split(',').map((v) => v.trim()))).size <= 16, fs.slice(0, 200));
});

/** A pretended card under a map drawn sixty times a second (`hz`): how it takes so long over each frame, one after the other (galaxy6-view.ts, `liveFrame`, as it goes about the same). */
function driven(takes: (counted: number, busy: number) => number, { seconds = 6, hz = 60, side = false, w = W, h = H, stars = 1.5e6, pacer = new Pacer6() } = {}) {
  const e = { ...view(side ? 4 : 50, 0), width: w, height: h }, cost = (k: number): number => costOf(e, PACES[k], stars, side), beat = 1000 / hz, on: Array<{ done: number; ms: number; counted: number }> = [], paces: number[] = [], done: number[] = [], took: number[] = []; let free = 0, busy = 1, stopped = -1;
  for (let i = 0; i < seconds * hz; i++) {
    const now = i * beat; while (on.length && on[0].done <= now) { const { ms, counted } = on.shift()!; pacer.took(ms, counted); done.push(now); }
    if (pacer.hopeless(cost(PACES.length - 1), now)) { stopped = i; break; }
    if (on.length > 1) { pacer.late(); paces.push(pacer.at); continue; }
    const k = pacer.next(cost, i === 0, AIM_MS), ms = takes(cost(k), busy), begins = Math.max(now, free); free = begins + ms; busy += (Math.min(ms / beat, 1) - busy) * 0.1; on.push({ done: free, ms, counted: cost(k) }); paces.push(k); took.push(ms);
  }
  const late = Math.floor(paces.length / 2), settled = done.filter((t) => t > (seconds * 1000) / 2); return { paces, took, stopped, pacer, fps: settled.length / (seconds / 2), changes: paces.slice(late).filter((k, i, a) => i && k !== a[i - 1]).length, last: paces.at(-1)! };
}
/** What the page itself has the card do for each of its frames: at two pixels to a point as much as the galaxy (measured on GitHub's Mac). */
const PAGE = { one: 2, two: 16 };
/** Always the same lots. */
const lots = (seed: number): (() => number) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };

test('the pace: sixty frames a second on every card that can, as fine as it can, and no going to and fro', () => {
  for (const side of [false, true]) for (const [w, h] of [[W, H], [2688, 1568]]) {
    let before = PACES.length;
    for (const f of [1, 0.6, 0.35, 0.15]) {
      const lot = lots(7), d = driven((c) => c * f * (0.9 + 0.2 * lot()), { side, w, h }), least = costOf({ ...view(50, 0), width: w, height: h }, PACES[PACES.length - 1], 1.5e6, side) * f;
      if (least < 0.9 * AIM_MS) assert.ok(d.fps >= 57, `${f} ${side} ${w}: ${d.fps} frames a second`); assert.ok(d.changes <= 3, `${f} ${side} ${w}: ${d.changes} changes`); assert.ok(d.last <= before, 'a faster card, a finer frame'); before = d.last;
    }
    // (a card six times as fast as GitHub's: whole frames, the finest or the next)
    assert.ok(before <= 1);
  }
});

test('the pace: a card that has little to do and runs slowly is not taken for a slow one; one that has something else to do for a while is given its fine frames again', () => {
  const lazy = driven((c, busy) => c * 0.35 * (busy < 0.45 ? 1.7 : 1), { seconds: 10 }), awake = driven((c) => c * 0.35, { seconds: 10 }); assert.ok(lazy.fps >= 57); assert.ok(lazy.last <= awake.last + 1, `${lazy.last} against ${awake.last}`);
  let n = 0; const held = driven((c) => c * 0.35 * (n++ > 60 && n < 90 ? 4 : 1), { seconds: 12 }); assert.ok(Math.max(...held.paces.slice(60, 120)) > awake.last); assert.ok(held.last <= awake.last + 1); assert.ok(held.fps >= 57);
});

test('the pace: a moment\'s hiccup of the card, or a page that wants much of it, is not taken for a card too slow for whole frames', () => {
  let n = 0; const e = view(50, 0), hiccup = driven((c) => (n++ > 40 && n < 52 ? 90 : c * 0.8)); assert.equal(hiccup.stopped, -1); assert.ok(hiccup.fps >= 55, `${hiccup.fps}`); assert.ok(costOf(e, PACES[8], 1.5e6, false) < 10);
  const retina = driven((c) => PAGE.two + c, { w: 2688, h: 1568 }); assert.equal(retina.stopped, -1); assert.ok(retina.fps > 30, `${retina.fps}`); assert.ok(retina.last >= PACES.length - 2);
  // (a card of the usual kind there: every frame, as large as the picture at rest)
  const usual = driven((c) => PAGE.two / 4 + c * 0.3, { w: 2688, h: 1568 }); assert.ok(usual.fps >= 57, `${usual.fps}`); assert.equal(PACES[usual.last].scale, 1, `${usual.last}`); const small = driven((c) => PAGE.one / 4 + c * 0.3); assert.ok(small.fps >= 57 && small.last <= 2, `${small.fps}, ${small.last}`);
  // (one that stays slow, but not three times too slow, is given up after a second or two)
  const slow = driven((c) => c * 7); assert.ok(slow.stopped > 40 && slow.stopped < 120, `${slow.stopped}`);
});

test('the pace: a card far too slow for whole frames is found out after a few of them, and is judged again only at rest, after a while; one like GitHub\'s is not', () => {
  const pacer = new Pacer6(), d = driven((c) => c * 40, { pacer }); assert.ok(d.stopped > 0 && d.took.length <= 6 && d.stopped < 100, `${d.took.length} frames of ${Math.round(d.took[0])} ms`); const e = view(50, 0), least = costOf(e, PACES[PACES.length - 1], 1.5e6, false), now = performance.now();
  assert.ok(pacer.barred && pacer.hopeless(least, now) && pacer.hopeless(least, now + 60e3), 'no movement asks it again'); pacer.learn(400, 10); assert.ok(pacer.hopeless(least, now)); assert.equal(pacer.asks(), false); assert.ok(pacer.hopeless(least, now - 60e3));
  assert.equal(driven((c) => c).stopped, -1); assert.equal(driven((c) => c, { side: true }).stopped, -1);
});

test('the pace: a card is judged at rest, and one that was ever quick enough is never held too slow again, whatever holds the computer up', () => {
  const e = view(50, 0), least = costOf(e, PACES[PACES.length - 1], 1.5e6, false), judged = (ms: number, looks = 4): Pacer6 => { const p = new Pacer6(); assert.ok(!p.hopeless(least) && p.asks() && !p.barred); for (let i = 0; i < looks && p.asks(); i++) p.learn(ms, 16); return p; };
  const good = judged(24); assert.equal(good.ratio, 3, 'twice what it took: nothing was drawn beside it'); assert.equal(good.asks(), false); assert.equal(good.hopeless(least), false); assert.equal(good.asks() || good.barred, false); for (let i = 0; i < 40; i++) good.took(500, 7); assert.equal(good.hopeless(least), false);
  // (GitHub's Mac, half a second for each of two frames in the middle of a turn: whole frames before and after, coarser for a moment)
  let n = 0; const stop = driven((c) => (n++ > 100 && n < 104 ? 491 : c * 1.3), { pacer: judged(21), seconds: 10 }); assert.equal(stop.stopped, -1); assert.ok(stop.fps >= 55, `${stop.fps}`);
  // (the same as the very first movement begins, before it was judged; and one that is quick by its own frames)
  n = 0; const first = driven((c) => (n++ < 3 ? 400 : c * 1.3)); assert.equal(first.stopped, -1); assert.ok(first.fps >= 55 && !first.pacer.asks(), `${first.fps}`);
  const bad = judged(500); assert.ok(bad.hopeless(least) && bad.barred && !bad.asks()); bad.learn(20, 16); assert.equal(bad.hopeless(least), false); assert.equal(bad.barred, false);
  // (four looks must say so, and the best of them counts: beside a galaxy in the making a card seems slower than it is)
  const beside = judged(500, 3); assert.ok(beside.asks() && !beside.hopeless(least)); beside.learn(24, 16); assert.ok(!beside.asks() && !beside.hopeless(least) && beside.ratio === 3);
  // (quick with a galaxy still in the making, which has few stars or none: judged once more by the finished one, a Windows computer without a card found too slow by that; and then by nothing less)
  const windows = judged(35); assert.equal(windows.hopeless(least), false); assert.ok(!windows.asks() && windows.asks(true)); for (let i = 0; i < 9; i++) windows.learn(400, 16); assert.equal(windows.hopeless(least), false, 'nothing but the finished one'); for (let i = 0; i < 4; i++) { assert.ok(!windows.hopeless(least) && windows.asks(true)); windows.learn(310, 16, true); } assert.ok(windows.hopeless(least) && windows.barred);
  const t = performance.now(), then = (ms: number): void => { performance.now = () => t + ms; }, real = performance.now; try { then(1e3); assert.ok(windows.asksIn > 500 && !windows.asks(true)); then(2.5e3); assert.ok(windows.asks(true) && !windows.asks()); for (let i = 0; i < 4; i++) windows.learn(310, 16, true); assert.ok(windows.hopeless(least, t + 2.5e3) && windows.asksIn > 9e3, 'and less often'); } finally { performance.now = real; }
  const mac = judged(8); mac.hopeless(least); mac.learn(9, 16, true); assert.equal(mac.hopeless(least), false); assert.equal(mac.asks(true) || mac.asks() || mac.barred, false); for (let i = 0; i < 40; i++) mac.took(500, 7); assert.equal(mac.hopeless(least), false);
  // (one not judged yet begins coarsely, and is fine soon)
  const usual = driven((c) => c * 0.3); assert.ok(usual.paces[0] >= 6 && usual.paces[40] <= 3 && usual.fps >= 57, usual.paces.slice(0, 60).join(' '));
  // (one judged at rest, whose moving frames take two and a half times as long as that, with the page's own drawing beside them: no more than two sizes on the way to its own)
  const small = driven((c) => c * 1.27, { pacer: judged(8.2) }), sizes = small.paces.map((k) => PACES[k].scale), many = new Set(sizes.slice(0, 60)).size; assert.ok(many <= 2, `${many} sizes: ${small.paces.slice(0, 60).join(' ')}`);
});

test('once the camera stands each frame may take longer, and is as large as the picture at rest on a card like GitHub\'s; never coarser than while it moved', () => {
  const e = view(50, 0), cost = (k: number): number => costOf(e, PACES[k], 1.5e6, false), p = new Pacer6(1); p.took(0, 0); p.at = PACES.length - 1; const k = p.still(cost); assert.equal(PACES[k].scale, 1); assert.ok(k < p.at); p.at = 0; assert.equal(p.still(cost), 0);
  p.ratio = 1e3; p.at = 5; assert.equal(p.still(cost), 5);
});

test('frames found done at one look share the time since the last: none is taken for one that cost nothing', () => {
  const at = { now: 0 }, done = new Set<object>(), gl = { SIGNALED: 1, SYNC_STATUS: 2, SYNC_GPU_COMMANDS_COMPLETE: 3, fenceSync: () => ({}), flush: () => {}, isContextLost: () => false, getSyncParameter: (f: object) => (done.has(f) ? 1 : 0), deleteSync: () => {} } as unknown as WebGL2RenderingContext;
  const seen: Array<[number, number]> = [], pacer = new Pacer6(); pacer.took = (ms, counted) => { seen.push([ms, counted]); }; const way = new Way6(gl, pacer), fences: object[] = []; (gl as unknown as { fenceSync: () => object }).fenceSync = () => { const f = {}; fences.push(f); return f; };
  way.sent(10, 0); way.sent(10, 16); assert.equal(way.many(20), 2); fences.forEach((f) => done.add(f)); assert.equal(way.many(40), 0); assert.deepEqual(seen, [[20, 10], [20, 10]]);
  way.sent(5, 100); way.sent(15, 116); fences.forEach((f) => done.add(f)); assert.equal(way.many(130), 0); assert.deepEqual(seen.slice(2), [[7.5, 5], [22.5, 15]]); way.free(); assert.equal(at.now, 0);
  // (those a card is learned from count from when it was given them, however late or soon the browser says that they are done: slower than it is it may seem, never quicker)
  const learnt: unknown[] = []; pacer.learn = (...a) => { learnt.push(a); }; way.sent(-16, 200, true); assert.equal(way.many(500), 1); fences.forEach((f) => done.add(f)); assert.equal(way.many(502), 0); assert.deepEqual(learnt, [[302, 16, true]]); assert.equal(seen.length, 4);
});

test('a star whose rays bring no number keeps the dust it had: kept, that would show it black until the view rests', () => {
  // (seen on a Mac, from the side: half the old and half the new is none for good, once one of them was. Asked by its bits, which no card may leave out as it may `isnan` or `x != x`)
  const none = (x: number): boolean => (new Uint32Array(new Float32Array([x]).buffer)[0] & 0x7f800000) === 0x7f800000; for (const x of [NaN, Infinity, -Infinity]) assert.ok(none(x)); for (const x of [0, -0, 1e-40, 3, -65504, 3e38]) assert.ok(!none(x));
  assert.match(TOLD_FS, /bool nought\(vec4 v\) \{ return any\(equal\(floatBitsToUint\(v\) & 0x7f800000u, uvec4\(0x7f800000u\)\)\); \}/);
  const read = [...TOLD_FS.matchAll(/(\w+) = textureLod\((u_before|u_met),/g)], asked = TOLD_FS.indexOf('if (nought(b) || nought(m)) discard;'); assert.deepEqual(read.map((m) => m[1]), ['b', 'm']); for (const m of read) assert.ok(m.index < asked); assert.ok(asked < TOLD_FS.lastIndexOf('o = vec4('));
  const drawn = STARS_VS.indexOf('g_veil = exp('), dust = STARS_VS.indexOf('float dust = texelFetch(u_veils, c, 0).x; if (nought(vec4(dust))) { gone(); return; }'); assert.ok(dust > 0 && dust < drawn && STARS_VS.split('u_veils, c').length === 2, 'and none is drawn with one');
});

test('a list of stars: the brightest first, no more than the pace has; what is not drawn is in the haze', () => {
  const limits = classesTo(3); for (let i = 1; i < limits.length; i++) assert.ok(limits[i] > limits[i - 1]); assert.equal(limits.at(-1), 3);
  const { card, held } = pretended(), l = new List6(card, [0, 0, 4 * RADIUS], { old: 3, aged: 3, young: 0 } as never, 0); assert.deepEqual(l.goes, { old: NONE, young: NONE }); assert.deepEqual(l.shown({ old: 3, young: 0 }), []);
  [[true, 2e4, -5, -4.5], [true, 3e4, -4.5, -4], [false, 1e5, NONE, 1], [false, 1e5, 1, 2], [false, 2e5, 2, 3]].forEach(([y, n, from, to]) => { l.room(y as boolean, n as number, from as number, to as number).laid = true; });
  assert.equal(l.many, 4.5e5); assert.deepEqual(l.goes, { old: 3, young: -4 }); assert.deepEqual(l.within(1e9), { old: 3, young: -4 });
  for (const most of [3e5, 2e5, 1.2e5]) { const g = l.within(most), n = l.shown(g).reduce((a, c) => a + c.n, 0); assert.ok(n <= Math.max(most, 1.5e5), `${n} of ${most}`); }
  // (always the brightest class of each kind)
  assert.deepEqual(l.within(1).old, 1); assert.ok(l.shown(l.within(1)).some((c) => c.young) && l.shown(l.within(1)).some((c) => !c.young));
  const left = (old: number, young: number): { old: readonly number[]; young: number } => { const v = l.left({ old, young }, 1, -4); return { old: v.old, young: v.young! }; }, none = left(NONE, NONE), some = left(2, -4.5), all = left(3, -4); assert.deepEqual([...none.old], [1, 1, 1]); for (let c = 0; c < 3; c++) { assert.ok(some.old[c] < 1 && all.old[c] < some.old[c] && all.old[c] >= 0); } assert.ok(none.young > some.young && Math.abs(all.young - 1) < 0.02);
  assert.equal(held.size, 15); l.free(); assert.equal(held.size, 0); assert.equal(l.many, 0);
});

test('the net: every place of the picture before lies where the camera of now has it, and what is nearer comes over what is farther', () => {
  const pairs: Array<[Eye6, Eye6]> = [[view(50, 0), view(50, -14)], [view(50, 0), view(22, 0)], [view(4, 0), view(4, 25)], [view(4, 0), view(30, -8)], [view(30, 0, 1), view(24, 12, 1.4)]];
  for (const [then, now] of pairs) {
    const k = orderOf(then, now), later = (a: readonly number[], b: readonly number[]): number => (k & 4 ? (a[0] - b[0]) * (k & 1 ? -1 : 1) : (a[1] - b[1]) * (k & 2 ? -1 : 1));
    for (const p of PLACES) { const near = p.map((v, i) => v - 1.5 * now.forward[i]) as unknown as V3, d = later(placeIn(then, near), placeIn(then, p)); assert.ok(d > 0, `${k}: ${d}`); }
  }
  // (in each of the orders the same cells, each of two triangles, one after the other)
  const [w, h] = [5, 3], all = cellsOf(w, h), n = all.length / 8, sets = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => { const c: string[] = []; for (let i = 0; i < n; i += 6) c.push([...all.subarray(k * n + i, k * n + i + 6)].join()); return c; });
  assert.equal(n, 6 * (w + 1) * (h + 1)); for (const s of sets) { assert.deepEqual([...s].sort(), [...sets[0]].sort()); assert.equal(new Set(s).size, (w + 1) * (h + 1)); } assert.ok(Math.max(...all) === (w + 2) * (h + 2) - 1); assert.deepEqual(sets[3], [...sets[0]].reverse()); assert.deepEqual(sets[7], [...sets[4]].reverse()); assert.equal(new Set(sets.map(String)).size, 8);
});

test('what lies beyond a picture\'s edges: a view has all of the galaxy or it does not, lies within an older one or it does not', () => {
  assert.ok(hasAll(view(50, 0))); assert.ok(hasAll(view(4, 0))); assert.equal(hasAll(view(50, 0, 1.5)), false); const all = allOf(view(30, 12, 3), 640); assert.ok(hasAll(all)); assert.ok(Math.abs(between6(all, view(30, 12, 3))) < 1e-3); assert.ok(Math.abs(between6(view(50, 0), view(20, 0)) - 30) < 1e-6);
  const near = view(50, 0, 2), far = view(50, 0, 1); assert.ok(within(far, near, [0, 0], W, H)); assert.equal(within(near, far, [0, 0], W, H), false); assert.equal(within(near, near, [0, 0], W, H), false);
  assert.ok(sameView(view(50, 0), eyeAt(view(50, 0), 0.5))); assert.equal(sameView(view(50, 0), view(50, 0.35)), false); assert.equal(sameView(view(50, 0), view(50, 0, 0.02)), false); assert.ok(perPixel(view(50, 0)) > 0.03); assert.ok(showsLifted(view(4, 0)) && !showsLifted(view(50, 0)));
});
