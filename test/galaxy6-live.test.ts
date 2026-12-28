// Look 6 while the camera moves (D3031, D3033): what holds the marks of docs/research/galaxy-look/b9/README.md without a graphics card. Every place of space, the bulge's and the dust's above the plane too, is taken over to
// where the camera of now has it; a frame's rays go through its pixels, as close together as the galaxy is fine; the pace a card gets, against pretended cards: the look first, thirty pictures a second at the least; the
// programs of a moving view, that they ask no more of a card than it has; the lists the stars are drawn from; the net a picture follows the camera on where no frame can be its own.
// (The same on pictures: e2e/galaxy-studio.e2e.ts, part `moving`; docs/research/galaxy-look/b9.)
import test from 'node:test';
import assert from 'node:assert/strict';
import type { Card6, Pic } from '../src/space/galaxy6-card.ts';
import { changed, NOUGHT, STARS_VS } from '../src/space/galaxy6-live-glsl.ts';
import { aheadOf, cellsFor, fewOf } from '../src/space/galaxy6-live.ts';
import { type By6, costOf, isNear, MOST_MS, PACES, Pacer6, raysOf, Way6 } from '../src/space/galaxy6-live-pace.ts';
import { classesTo, List6, NONE } from '../src/space/galaxy6-live-stars.ts';
import { allOf, backTo, between6, cellsOf, hasAll, netPrograms, orderOf, sameView, within } from '../src/space/galaxy6-net.ts';
import { type Eye6, longLens, middleOf, perPixel, showsLifted, type V3 } from '../src/space/galaxy6-photo.ts';
import { milkyWayPlan } from '../src/space/galaxy6-plan.ts';
import { RADIUS } from '../src/space/galaxy6-settings.ts';
import { eyeAt, eyeMoved, follows, placeIn } from '../src/space/galaxy6-view-eye.ts';

const W = 1916, H = 1118, view = (lat: number, lon: number, zoom = 0): Eye6 => longLens(lat, lon, zoom, W, H);
/** Places the eye follows: the disc's, some way out; the bulge's and the dust's over and under it. */
const PLACES: V3[] = [[0, 0, 0], [8, -5, 0], [-12, 9, 0], [0.6, 0.4, 1.9], [-1.1, 0.7, -1.4], [5, 5, 0.6], [-7, 2, -0.5], [14, -3, 0.35]];
/** As the programs do it (NET_VS): where what a pixel shows, so deep, lies in another picture. */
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

test('a frame\'s rays go through the middles of its pixels, however far apart they stand', () => {
  const all = PACES.flatMap((p) => [p.above, p.side, p.raised, ...p.lit, ...(p.through ? [p.through] : []), ...(p.near ? [p.near] : [])]); assert.deepEqual([PACES[0].through, PACES[0].side], [[1, 1], [1, 1]], 'at the finest pace each pixel has its own');
  for (const by of all) for (const e of [view(50, 20), { ...view(4, 20), part: { x: 0, y: 0, w: 2100, h: 1000 } }]) {
    const at: By6 = [by[0] >> 1, by[1] >> 1], few = fewOf(e, by, at), [mx, my] = middleOf(e), [ax, ay] = middleOf(few); assert.ok(few.width * by[0] >= W && few.height * by[1] >= H);
    for (const [i, j] of [[0, 0], [7, 3], [few.width - 1, few.height - 1]]) for (let c = 0; c < 3; c++) {
      const ray = (i + 0.5 - ax) * few.right[c] + (j + 0.5 - ay) * few.up[c], pixel = (i * by[0] + at[0] + 0.5 - mx) * e.right[c] + (j * by[1] + at[1] + 0.5 - my) * e.up[c]; assert.ok(Math.abs(ray - pixel) < 1e-6);
    }
  }
});

test('rays stand no farther apart than the dust is fine: every pixel its own for a whole galaxy; the nearer the farther apart, from above with the finer dust told by each pixel; and they read a map as fine as that', () => {
  const [p] = PACES, many = (zoom: number, side: boolean): By6 | null => raysOf(view(side ? 12 : 50, 0, zoom), p, side); for (const side of [false, true]) assert.deepEqual([many(-1, side), many(0, side)], [[1, 1], [1, 1]]);
  assert.ok(!isNear(view(50, 0, 0.4)) && isNear(view(50, 0, 0.6))); assert.deepEqual(many(2, false), [2, 2]); assert.deepEqual([many(1, true), many(1.6, true), many(2.2, true), many(5, true)], [[1, 1], [2, 1], [3, 2], [4, 2]]);
  // (no wider than two cells of the finest dust the maps of a whole view have, till the finer pieces themselves are read)
  for (let zoom = -1; zoom < 5; zoom += 0.1) { const e = view(12, 0, zoom), by = raysOf(e, p, true)!, n = cellsFor(e, by); if (n) assert.ok(40 / n <= 1.45 * by[0] * perPixel(e), `${zoom}: ${n} cells`); else assert.ok(by[0] * perPixel(e) < 0.018); }
});

/** What of a program's text a card reads: without the parts that are switched off (`#ifdef` of what is not defined; both ways of an `#if`). */
const alive = (text: string): string => {
  const said = new Set<string>(), on: Array<boolean | null> = []; return text.split('\n').filter((l) => {
    const [, what, name] = /^\s*#\s*(\w+)\s*(\w+)?/.exec(l) ?? []; if (what === 'ifdef' || what === 'ifndef') on.push(said.has(name) === (what === 'ifdef')); else if (what === 'if') on.push(null); else if (what === 'else') { const was = on.pop()!; on.push(was === null ? null : !was); } else if (what === 'endif') on.pop(); else { if (!on.includes(false)) { if (what === 'define') said.add(name); return true; } } return false;
  }).join('\n');
};
test('a program changed in some places: each stands in it once, or it is not the program these were written for', () => {
  assert.equal(changed('a b c', ['b', 'd'], ['c', 'e']), 'a d e'); assert.throws(() => changed('a b c', ['x', 'y'])); assert.throws(() => changed('a b b', ['b', 'c']));
  // (and no program of a moving view or of the net asks for more than the 16 pictures every card has: D437)
  const all = [...aheadOf(milkyWayPlan().s), ...netPrograms()]; assert.ok(all.length > 20);
  // (D3033: a card of Apple's leaves out every short cut in a program that asks `isnan` or `isinf` anywhere: rays through the dust took five to ten times as long. Broken numbers are found by their bits)
  for (const [vs, fs] of aheadOf(milkyWayPlan().s)) for (const text of [vs, fs]) assert.ok(!/\bis(nan|inf)\s*\(/.test(text), text.slice(0, 200));
  for (const [vs, fs] of all) for (const text of [vs, fs].map(alive)) assert.ok(new Set([...text.matchAll(/uniform\s+(?:highp\s+|mediump\s+|lowp\s+)?[iu]?sampler\w+\s+([^;]+);/g)].flatMap((m) => m[1].split(',').map((v) => v.trim()))).size <= 16, fs.slice(0, 200));
});

/** A pretended card under a map drawn sixty times a second (`hz`): how it takes so long over each frame, one after the other (galaxy6-view.ts, `liveFrame`, as it goes about the same). */
type View = 'above' | 'side' | 'near' | 'under'; const VIEWS: Record<View, readonly [number, number]> = { above: [57, 0], side: [6, 0], near: [50, 2.4], under: [12, 2.2] };
const seen = (name: View, w = W, h = H): Eye6 => longLens(VIEWS[name][0], 0, VIEWS[name][1], w, h), priced = (e: Eye6, stars = 1.5e6): ((k: number) => number) => (k) => costOf(e, PACES[k], stars, showsLifted(e));
function driven(takes: (counted: number, busy: number) => number, { seconds = 6, hz = 60, name = 'above' as View, w = W, h = H, pacer = new Pacer6() } = {}) {
  const cost = priced(seen(name, w, h)), beat = 1000 / hz, on: Array<{ done: number; ms: number; counted: number }> = [], paces: number[] = [], done: number[] = [], took: number[] = []; let free = 0, busy = 1, stopped = -1;
  for (let i = 0; i < seconds * hz; i++) {
    const now = i * beat; while (on.length && on[0].done <= now) { const { ms, counted } = on.shift()!; pacer.took(ms, counted); done.push(now); }
    if (pacer.hopeless(cost(PACES.length - 1), now)) { stopped = i; break; }
    if (on.length > 1) { paces.push(pacer.at); continue; }
    const k = pacer.next(cost, i === 0), ms = takes(cost(k), busy), begins = Math.max(now, free); free = begins + ms; busy += (Math.min(ms / beat, 1) - busy) * 0.1; on.push({ done: free, ms, counted: cost(k) }); paces.push(k); took.push(ms);
  }
  const late = Math.floor(paces.length / 2), settled = done.filter((t) => t > (seconds * 1000) / 2); return { paces, took, stopped, pacer, fps: settled.length / (seconds / 2), changes: paces.slice(late).filter((k, i, a) => i && k !== a[i - 1]).length, last: paces.at(-1)! };
}
/** What the page itself has the card do for each of its frames (measured on GitHub's Mac; at two pixels to a point much more). */
const PAGE = { one: 2, two: 8 };
/** Always the same lots. */
const lots = (seed: number): (() => number) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };

test('the prices: no pace is dearer than a finer one, whatever is looked at; the smaller ones come last, and not one of full size after them', () => {
  for (const name of Object.keys(VIEWS) as View[]) for (const [w, h] of [[W, H], [2688, 1568]]) { const cost = priced(seen(name, w, h)); PACES.forEach((_, k) => { if (k) assert.ok(cost(k) <= cost(k - 1) * 1.001, `${name} ${w}, ${k}: ${cost(k)} after ${cost(k - 1)}`); }); }
  PACES.forEach((p, k) => { if (k) assert.ok(p.scale <= PACES[k - 1].scale); }); assert.ok(PACES[5].scale === 1 && PACES[0].stars === PACES[3].stars, 'as many stars, or their picture would be laid anew with each change');
});

test('the pace: the look first. The finest that a card makes thirty times a second, though a coarser one would come more often; no going to and fro (D3033)', () => {
  for (const name of Object.keys(VIEWS) as View[]) for (const [w, h] of [[W, H], [2688, 1568]]) {
    const cost = priced(seen(name, w, h)); let before = PACES.length;
    for (const f of [1.6, 1, 0.6, 0.35, 0.15]) {
      const lot = lots(7), d = driven((c) => c * f * (0.95 + 0.1 * lot()), { name, w, h, seconds: 10 }), best = PACES.findIndex((_, k) => cost(k) * f <= MOST_MS), told = `${name} ${w}, ${f}: ${d.last} for ${best}, ${d.fps.toFixed(0)} a second`;
      assert.equal(d.stopped, -1, told); assert.ok(d.last <= best + 1 && d.fps >= 29, told); assert.ok(d.last >= best || cost(d.last) * f <= 1.14 * MOST_MS * 1.05, `${told}: finer than it can be`); assert.ok(d.changes <= 4, `${told}, ${d.changes} changes`); assert.ok(d.last <= before + 1, 'a faster card, a finer frame'); before = d.last;
      if (best < 6) assert.equal(PACES[d.last].scale, 1, `${told}: as large as at rest as long as thirty a second can be had`);
    }
    assert.equal(before, 0, 'a card six times as fast as GitHub\'s Mac: as at rest, whatever is looked at');
  }
});

test('the pace: a card that has little to do and runs slowly is not taken for a slow one; one that has something else to do for a while is given its fine frames again', () => {
  const lazy = driven((c, busy) => c * 0.5 * (busy < 0.45 ? 1.7 : 1), { seconds: 10 }); assert.ok(lazy.fps >= 30 && lazy.last === 0, `${lazy.last}`);
  let n = 0; const held = driven((c) => c * 0.5 * (n++ > 90 && n < 120 ? 5 : 1), { seconds: 12 }); assert.ok(Math.max(...held.paces.slice(90, 200)) > 0); assert.equal(held.last, 0); assert.ok(held.fps >= 50, `${held.fps}`);
});

test('the pace: a moment\'s hiccup of the card, or a page that wants much of it, is not taken for a card too slow for whole frames', () => {
  let n = 0; const e = seen('above'), hiccup = driven((c) => (n++ > 40 && n < 52 ? 90 : c * 0.8), { seconds: 10 }); assert.equal(hiccup.stopped, -1); assert.ok(hiccup.fps >= 30 && hiccup.last === 0, `${hiccup.fps}, ${hiccup.last}`); assert.ok(priced(e)(PACES.length - 1) < 10);
  // (GitHub's Mac, a small part of a card, with the page's own drawing beside it, at two pixels to a point: as large as at rest from anywhere over the galaxy)
  for (const name of ['above', 'near', 'side'] as View[]) { const retina = driven((c) => PAGE.two + c, { w: 2688, h: 1568, name, seconds: 10 }); assert.equal(retina.stopped, -1); assert.ok(retina.fps >= 28 && PACES[retina.last].scale === 1, `${name}: ${retina.fps}, ${retina.last}`); }
  // (a card of the usual kind there)
  const usual = driven((c) => PAGE.two / 4 + c * 0.3, { w: 2688, h: 1568, seconds: 10 }); assert.ok(usual.fps >= 55 && usual.last === 0, `${usual.fps}, ${usual.last}`); const small = driven((c) => PAGE.one / 4 + c * 0.3); assert.ok(small.fps >= 57 && small.last === 0, `${small.fps}, ${small.last}`);
  // (one that stays slow is given up after a second or two)
  const slow = driven((c) => c * 9); assert.ok(slow.stopped > 40 && slow.stopped < 120, `${slow.stopped}`);
});

test('the pace: what the page has of every frame is not taken for the galaxy\'s part: no frame is made coarser, or smaller, for time that cannot be won so (D3033, GitHub\'s Mac)', () => {
  const rested = (name: View, by = 1): Pacer6 => { const p = new Pacer6(), least = priced(seen(name))(PACES.length - 1); p.hopeless(least); p.learn(2 * by * least, 2 * least, true); p.hopeless(least); return p; }, lot = lots(5);
  for (const name of Object.keys(VIEWS) as View[]) for (const page of [0, 8, 16, 24, 40]) {
    const d = driven((c) => page + c * (0.9 + 0.2 * lot()), { name, seconds: 14, pacer: rested(name) }), cost = priced(seen(name)), best = PACES.findIndex((p, k) => page + cost(k) <= (p.scale === 1 ? 1.14 : 1) * MOST_MS), coarse = PACES.length - 1, told = `${name} ${page}: ${d.last} for ${best}, ${d.fps.toFixed(0)} a second, ${d.changes} changes`; if (process.env.TOLD) console.log(told);
    assert.equal(d.stopped, -1); assert.equal(PACES[d.last].scale, 1, told); if (best >= 0 && best < 6) assert.ok(d.last <= best + 2 && d.last >= best - 1, told); else assert.ok(page + cost(d.last) <= 1.43 * (page + cost(coarse)), told);
    assert.ok(d.fps >= Math.min(29, 0.69 * (1000 / (page + cost(coarse)))), told); assert.ok(d.changes <= 6, told);
  }
  // (GitHub's Mac as it is: the times go to and fro by half, a movement's first frames take thrice as long, now and then one takes four times as long, or half a second of them twice: full size all the way, and mostly as fine as it can be)
  for (const [name, w, h] of [['above', W, H], ['side', W, H], ['near', W, H], ['above', 2688, 1568]] as const) {
    const lot = lots(11), p = rested(name), all: number[] = []; let slow = 0; for (let turn = 0; turn < 8; turn++) { let n = 0; const d = driven((c) => { n++; if (n % 60 === 30) slow = 14; const at = (9 + 1.05 * c) * Math.exp(0.9 * (lot() + lot() - 1)); return at * (n < 7 ? 3 : 1) * (lot() < 0.02 ? 4 : 1) * (slow-- > 0 ? 2 : 1); }, { name, w, h, seconds: 4, pacer: p }); all.push(...d.paces); }
    const full = all.filter((k) => PACES[k].scale === 1).length / all.length, cost = priced(seen(name, w, h)), best = PACES.findIndex((_, k) => 9 + 1.05 * cost(k) <= MOST_MS), near = all.filter((k) => k <= best + 1).length / all.length, told = `${name} ${w}: full size ${(100 * full).toFixed(0)} %, ${best} or next to it ${(100 * near).toFixed(0)} %, ${p.ratio.toFixed(2)}`; if (process.env.TOLD) console.log(told);
    assert.ok(full > 0.95 && near > 0.55, told);
  }
  // (a machine without a card, as GitHub's Windows is, judged by a galaxy not half made and too kindly, or not at all: the coarsest frames, though they save little, till it is found out)
  for (const known of [true, false]) {
    const cost = priced(seen('above', 958, 560)), least = cost(PACES.length - 1), p = new Pacer6(), at: number[] = []; p.hopeless(least); if (known) p.learn(2 * 8.9 * least, 2 * least); let held = 0;
    for (let i = 0; i < 40 && !held; i++) { const k = p.next(cost, i === 0); at.push(k); p.took(14 * cost(k), cost(k)); if (p.hopeless(least)) held = i; }
    if (!known) assert.ok(held > 0 && held < 16, `found out after ${held}`); assert.ok(at.slice(known ? 0 : 4).every((k) => k === PACES.length - 1), `${known}: ${at.join('')}`);
  }
  // (judged at rest as it woke, four and twenty times too slow, as it was on GitHub's Mac: a frame's own time tells better within the first second; never is a picture made smaller before full size was tried)
  for (const by of [4, 20]) for (const [name, w, h] of [['above', W, H], ['side', W, H], ['above', 2688, 1568]] as const) {
    const p = new Pacer6(), cost = priced(seen(name, w, h)), least = cost(PACES.length - 1); p.hopeless(least); for (let i = 0; i < 5; i++) { p.learn(2 * by * least, 2 * least, true); p.hopeless(least); } const d = driven((c) => 6 + c, { name, w, h, seconds: 4, pacer: p }), told = `${name} ${w} ${by}: ${d.paces.slice(0, 60).join('')} ${d.last}`; if (process.env.TOLD) console.log(told);
    if (by === 4) { assert.equal(PACES[d.last].scale, 1, told); assert.ok(d.fps >= 28, `${told}: ${d.fps}`); if (w === W) assert.ok(d.paces.every((k) => PACES[k].scale === 1), told); }
  }
  // (and three times too quick, as it was there at two pixels to a point, where it stayed at the finest at ten a second: put right within the first second and a half: never under some 20 a second, and full size all the way)
  for (const [name, w, h] of [['above', W, H], ['side', W, H], ['above', 2688, 1568], ['side', 2688, 1568]] as const) for (const page of [6, 12]) {
    const cost = priced(seen(name, w, h)), d = driven((c) => page + 1.1 * c, { name, w, h, seconds: 4, pacer: rested(name, 0.31) }), n = d.took.findIndex((_, i) => d.took.slice(0, i + 1).reduce((a, x) => a + x, 0) > 1500), late = d.took.slice(n), mean = late.reduce((a, x) => a + x, 0) / late.length, told = `${name} ${w} ${page}: ${d.paces.slice(0, 50).join('')} ${d.last}, ${mean.toFixed(0)} ms after a while, ${(page + 1.1 * cost(5)).toFixed(0)} at the coarsest of full size`; if (process.env.TOLD) console.log(told);
    assert.ok(d.paces.every((k) => PACES[k].scale === 1), told); assert.ok(mean <= Math.max(1000 / 20, 1.1 * (page + 1.1 * cost(5))), told);
  }
  // (a card that seemed three times slower at rest, where it slept, than it is)
  const slept = driven((c) => 4 + c * 0.5, { seconds: 8, pacer: rested('above', 1.5) }); assert.equal(slept.last, 0); assert.ok(slept.pacer.ratio < 1.5);
});

test('the pace: a card far too slow for whole frames is found out after a few of them, and is judged again only at rest, after a while; one like GitHub\'s is not', () => {
  const pacer = new Pacer6(), d = driven((c) => c * 40, { pacer }); assert.ok(d.stopped > 0 && d.took.length <= 6 && d.stopped < 120, `${d.took.length} frames of ${Math.round(d.took[0])} ms`); const least = priced(seen('above'))(PACES.length - 1), now = performance.now();
  assert.ok(pacer.barred && pacer.hopeless(least, now) && pacer.hopeless(least, now + 60e3), 'no movement asks it again'); pacer.learn(400, 10); assert.ok(pacer.hopeless(least, now)); assert.equal(pacer.asks(), false); assert.ok(pacer.hopeless(least, now - 60e3));
  assert.equal(driven((c) => c).stopped, -1); assert.equal(driven((c) => c, { name: 'under' }).stopped, -1);
});

test('the pace: a card is judged at rest, and one that was ever quick enough is never held too slow again, whatever holds the computer up', () => {
  const cost = priced(seen('above')), least = cost(PACES.length - 1), judged = (ms: number, looks = 4): Pacer6 => { const p = new Pacer6(); assert.ok(!p.hopeless(least) && p.asks() && !p.barred); for (let i = 0; i < looks && p.asks(); i++) p.learn(ms, 16); return p; };
  const good = judged(24); assert.ok(Math.abs(good.ratio - 1.5) < 1e-9 && good.page === 4, 'what it took, and a little for the page: nothing was drawn beside it'); assert.equal(good.asks(), false); assert.equal(good.hopeless(least), false); assert.equal(good.asks() || good.barred, false); for (let i = 0; i < 40; i++) good.took(500, 7); assert.equal(good.hopeless(least), false);
  // (GitHub's Mac, half a second for each of two frames in the middle of a turn: whole frames before and after, coarser for a moment)
  let n = 0; const stop = driven((c) => (n++ > 100 && n < 104 ? 491 : c * 1.3), { pacer: judged(21), seconds: 12 }); assert.equal(stop.stopped, -1); assert.ok(stop.fps >= 30 && stop.last <= 1, `${stop.fps}, ${stop.last}`);
  // (the same as the very first movement begins, before it was judged; and one that is quick by its own frames)
  n = 0; const first = driven((c) => (n++ < 3 ? 400 : c * 1.3), { seconds: 10 }); assert.equal(first.stopped, -1); assert.ok(first.fps >= 30 && !first.pacer.asks(), `${first.fps}`);
  const bad = judged(500); assert.ok(bad.hopeless(least) && bad.barred && !bad.asks()); bad.learn(20, 16); assert.equal(bad.hopeless(least), false); assert.equal(bad.barred, false);
  // (four looks must say so, and the best of them counts: beside a galaxy in the making a card seems slower than it is)
  const beside = judged(500, 3); assert.ok(beside.asks() && !beside.hopeless(least)); beside.learn(24, 16); assert.ok(!beside.asks() && !beside.hopeless(least) && Math.abs(beside.ratio - 1.5) < 1e-9);
  // (quick with a galaxy still in the making, which has few stars or none: judged once more by the finished one, a Windows computer without a card found too slow by that; and then by nothing less)
  const windows = judged(35); assert.equal(windows.hopeless(least), false); assert.ok(!windows.asks() && windows.asks(true)); for (let i = 0; i < 9; i++) windows.learn(400, 16); assert.equal(windows.hopeless(least), false, 'nothing but the finished one'); for (let i = 0; i < 4; i++) { assert.ok(!windows.hopeless(least) && windows.asks(true)); windows.learn(310, 16, true); } assert.ok(windows.hopeless(least) && windows.barred);
  const t = performance.now(), then = (ms: number): void => { performance.now = () => t + ms; }, real = performance.now; try { then(1e3); assert.ok(windows.asksIn > 500 && !windows.asks(true)); then(2.5e3); assert.ok(windows.asks(true) && !windows.asks()); for (let i = 0; i < 4; i++) windows.learn(310, 16, true); assert.ok(windows.hopeless(least, t + 2.5e3) && windows.asksIn > 9e3, 'and less often'); } finally { performance.now = real; }
});

test('the pace: a card that was quick with a galaxy still in the making is found too slow by the first second of a movement over the finished one, a hiccup or two not counted', () => {
  const cost = priced(seen('above')), least = cost(PACES.length - 1), drafted = (): Pacer6 => { const p = new Pacer6(); for (let i = 0; i < 4; i++) { p.took(25, least); p.hopeless(least); } assert.ok(!p.asks() && p.asks(true)); p.finished = true; return p; };
  const slow = drafted(); let ms = 0; while (!slow.hopeless(least) && ms < 5e3) { slow.took(290, least); ms += 290; } assert.ok(ms < 1300 && slow.barred, `${ms}`);
  const usual = drafted(); for (let i = 0; i < 200; i++) { usual.took(i % 50 < 3 ? 490 : 17, least); assert.ok(!usual.hopeless(least)); }
  const judged = drafted(); judged.learn(24, 16, true); judged.hopeless(least); for (let i = 0; i < 20; i++) { judged.took(400, least); assert.ok(!judged.hopeless(least), 'judged by the finished one: for good'); }
});

test('the pace: found quick by small frames nobody sees, a card is asked four times more by two as fine as it should manage, and the quickest counts: a movement\'s very first frame is as at rest then (D3033)', () => {
  const cost = priced(seen('above')), last = PACES.length - 1, mac = new Pacer6(); assert.equal(mac.trial(cost, true), last - 1, 'nothing known: a small one'); mac.hopeless(cost(last)); mac.learn(2.6 * cost(last - 1), 2 * cost(last - 1), true); assert.equal(mac.hopeless(cost(last)), false);
  assert.ok(mac.asks(true) && !mac.asks()); assert.equal(mac.trial(cost, false), last - 1); assert.equal(mac.trial(cost, true), 0); for (const by of [2.1, 5, 1, 1.4]) { assert.ok(mac.asks(true)); mac.learn(by * 2 * cost(0), 2 * cost(0), true); assert.equal(mac.hopeless(cost(last)), false); } assert.equal(mac.ratio, 1); assert.ok(!mac.asks(true) && !mac.asks() && !mac.barred); assert.equal(mac.next(cost, true), 0);
  // (a slow one is not asked for frames that hold the computer up)
  const slow = new Pacer6(); slow.hopeless(cost(last)); slow.learn(6 * 2 * cost(last - 1), 2 * cost(last - 1), true); slow.hopeless(cost(last)); const k = slow.trial(cost, true); assert.ok(k > 0 && 6 * cost(k) <= 80, `${k}`); for (let i = 0; i < 6 && slow.asks(true); i++) { slow.learn(6 * 2 * cost(k), 2 * cost(k), true); slow.hopeless(cost(last)); } assert.ok(!slow.asks(true), 'some times, not for ever');
  // (one not judged yet begins with small frames, and has fine ones soon)
  const usual = driven((c) => c * 0.3); assert.ok(usual.paces[0] >= 6 && usual.paces[40] === 0 && usual.fps >= 57, usual.paces.slice(0, 60).join(' ')); for (let i = 0; i < 40; i++) mac.took(500, 7); assert.equal(mac.hopeless(cost(last)), false);
});

test('once the camera stands each frame may take a little longer, on a card like GitHub\'s as fine as at rest; never coarser than while it moved', () => {
  const cost = priced(seen('above')), p = new Pacer6(1); p.took(0, 0); p.at = PACES.length - 1; assert.equal(p.still(cost), 0); p.at = 0; assert.equal(p.still(cost), 0); p.ratio = 1e3; p.at = 5; assert.equal(p.still(cost), 5);
});

test('frames found done at one look share the time since the last: none is taken for one that cost nothing', () => {
  const at = { now: 0 }, done = new Set<object>(), gl = { SIGNALED: 1, SYNC_STATUS: 2, SYNC_GPU_COMMANDS_COMPLETE: 3, fenceSync: () => ({}), flush: () => {}, isContextLost: () => false, getSyncParameter: (f: object) => (done.has(f) ? 1 : 0), deleteSync: () => {} } as unknown as WebGL2RenderingContext;
  const seen: Array<[number, number]> = [], pacer = new Pacer6(); pacer.took = (ms, counted) => { seen.push([ms, counted]); }; const way = new Way6(gl, pacer), fences: object[] = []; (gl as unknown as { fenceSync: () => object }).fenceSync = () => { const f = {}; fences.push(f); return f; };
  way.sent(10, 0); way.sent(10, 16); assert.equal(way.many(20), 2); fences.forEach((f) => done.add(f)); assert.equal(way.many(40), 0); assert.deepEqual(seen, [[20, 10], [20, 10]]);
  way.sent(5, 100); way.sent(15, 116); fences.forEach((f) => done.add(f)); assert.equal(way.many(130), 0); assert.deepEqual(seen.slice(2), [[7.5, 5], [22.5, 15]]); way.free(); assert.equal(at.now, 0);
  // (those a card is learned from count from when it was given them, however late or soon the browser says that they are done: slower than it is it may seem, never quicker)
  const learnt: unknown[] = []; pacer.learn = (...a) => { learnt.push(a); }; way.sent(-16, 200, true); assert.equal(way.many(500), 1); fences.forEach((f) => done.add(f)); assert.equal(way.many(502), 0); assert.deepEqual(learnt, [[302, 16, true]]); assert.equal(seen.length, 4);
});

test('rays that bring no number are left out, and no star is drawn behind one: kept, it would stand black till the view rests', () => {
  // (asked by its bits, which no card may leave out as it may `isnan` or `x != x`)
  const none = (x: number): boolean => (new Uint32Array(new Float32Array([x]).buffer)[0] & 0x7f800000) === 0x7f800000; for (const x of [NaN, Infinity, -Infinity]) assert.ok(none(x)); for (const x of [0, -0, 1e-40, 3, -65504, 3e38]) assert.ok(!none(x));
  assert.match(NOUGHT, /bool nought\(vec4 v\) \{ return any\(equal\(floatBitsToUint\(v\) & 0x7f800000u, uvec4\(0x7f800000u\)\)\); \}/); const side = STARS_VS(true), read = ['u_before', 'u_between', 'u_met'].map((n) => side.indexOf(`textureLod(${n}, k, 0.0)`)), asked = side.indexOf('if (nought(b) || nought(c_) || nought(vec4(all))) return vec3(0.0);'); for (const i of read) assert.ok(i > 0 && i < asked);
  const fine = aheadOf(milkyWayPlan().s).map(([, fs]) => fs).filter((fs) => fs.includes('out vec4 o_between')); assert.ok(fine.length >= 4); for (const fs of fine) assert.match(fs, /if \(nought\(L\) \|\| nought\(vec4\(T, tau\)\) \|\| nought\(before\) \|\| nought\(between\)\) return;/);
});

test('from the side the disc\'s stars rise and sink with its dust, as at rest; those of the middle do not (D3033)', () => {
  assert.ok(STARS_VS(true).includes('if (kind != 1) s.z += rise(s.xy);') && !STARS_VS(false).includes('rise(')); const lifted = aheadOf(milkyWayPlan().s).map(([, fs]) => fs).filter((fs) => fs.includes('u_threads')); assert.ok(lifted.length > 0, 'and the gas over the layer has rays of its own');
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
