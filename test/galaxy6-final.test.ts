// Look 6 in every picture but the map's own (D3014): how a large picture is cut into parts, how a small one is the map's
// made small, the camera of a picture and of a film's near lens, and the pieces of gas the parts ask for.
import test from 'node:test';
import assert from 'node:assert/strict';
import { drawnLarger, Final6, gridOf, largerBy, softly } from '../src/space/galaxy6-final.ts';
import { Small6 } from '../src/space/galaxy6-small.ts';
import { shotsAbout, type GalaxyShot } from '../src/space/galaxy-volume.ts';
import type { Card6 } from '../src/space/galaxy6-card.ts';
import type { Made6 } from '../src/space/galaxy6-making.ts';
import { discWarp } from '../src/space/galaxy6-make.ts';
import { layerOf, Near6, cellAt, SETS, shownPieces, sideAt, WIDE_PIECES } from '../src/space/galaxy6-near.ts';
import { FAR_OFF, longLens, middleOf, partOf, perPixel, type Eye6 } from '../src/space/galaxy6-photo.ts';
import { EXT, RADIUS } from '../src/space/galaxy6-settings.ts';
import { milkyWayPlan } from '../src/space/galaxy6-plan.ts';
import { eyeAt, eyeOf, eyeOfShot, shrunk } from '../src/space/galaxy6-view-eye.ts';
import { shotOf } from '../src/space/galaxy-volume.ts';
import { filmCamera } from '../src/presentation/galaxy-film.ts';
import { CAMERA_DISTANCE, makeSpaceView, spaceCamera } from '../src/space/space-view.ts';

const LY = 3261.6, S = milkyWayPlan().s, WARP = discWarp(S);
const near = (a: readonly number[], b: readonly number[], by: number, what: string): void => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= by, `${what}: ${a} against ${b}`));

test('a picture as large as a map\'s is drawn as one; a larger one tells how many of its pixels are one of the map\'s, and its parts cover it, none too large', () => {
  assert.equal(largerBy(1916, 1118), 1); assert.equal(largerBy(960, 540), 1); assert.ok(Math.abs(largerBy(3832, 2236) - 2) < 1e-9); assert.ok(largerBy(8192, 4780) > 4.2);
  for (const [w, h] of [[2560, 1440], [3832, 2236], [8192, 4780], [7016, 9933], [1200, 20000]]) for (const most of [1024, 512, 256]) {
    const g = gridOf(w, h, most); assert.ok(g.w * g.across >= w && g.h * g.down >= h && g.w <= most && g.h <= most && !(g.w % 2) && !(g.h % 2), `${w} by ${h}: ${JSON.stringify(g)}`);
  }
});

test('a picture\'s own tiles are the parts it is drawn in: they cover it once', () => {
  for (const [W, H] of [[2400, 1400], [3832, 2236], [1130, 5000]]) {
    const grid = gridOf(W, H, 1024), tiles = (Object.assign(Object.create(Final6.prototype) as object, { width: W, height: H, grid, up: 1, by: 2 }) as unknown as Final6).tiles, seen = new Uint8Array(W * H);
    for (const [x, y, w, h] of tiles) { assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= W && y + h <= H, `${[x, y, w, h]}`); for (let r = y; r < y + h; r++) for (let c = x; c < x + w; c++) seen[r * W + c]++; }
    assert.ok(seen.every((v) => v === 1), `${W} by ${H}`);
  }
});

test('a small picture is drawn as large as a map shows it, and each of its pixels is the mean of what it covers', () => {
  assert.equal(drawnLarger(1920, 1080), 1); assert.equal(drawnLarger(1916, 1118), 1); assert.ok(Math.abs(drawnLarger(320, 180) - 1118 / 180) < 1e-9); assert.ok(Math.abs(drawnLarger(1280, 720) - 1118 / 720) < 1e-9);
  // (a picture so long and low that it would grow too large grows less)
  assert.ok(2000 * 200 * drawnLarger(2000, 200) ** 2 <= 4.2e6 + 1);
  // a slope stays the slope, to the half level a byte leaves
  const W = 70, H = 45, by = 3.5, px = new Uint8Array(4 * W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) px.set([20 + 2 * x, 10 + 3 * y, 7, 255], 4 * (y * W + x));
  const w = 20, h = 12, out = shrunk(px, W, H, w, h, by);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) near([...out.subarray(4 * (y * w + x), 4 * (y * w + x) + 4)], [20 + 2 * ((x + 0.5) * by - 0.5), 10 + 3 * ((H - h * by) / 2 + (y + 0.5) * by - 0.5), 7, 255], 0.51, `${x},${y}`);
  // a see-through pixel's colour does not count, its emptiness does
  const two = shrunk(new Uint8Array([200, 100, 50, 255, 9, 9, 9, 0, 200, 100, 50, 255, 9, 9, 9, 0]), 2, 2, 1, 1, 2); near([...two], [200, 100, 50, 127.5], 0.51, 'half empty');
});

test('a part of a picture looks where the whole does; a part of a part too; and in fewer pixels the same', () => {
  const e = longLens(28, -60, 1, 3000, 2000), p = partOf(e, 100, 300, 512, 256), [x, y] = middleOf(p); assert.deepEqual([x, y], [1400, 700]);
  assert.deepEqual(middleOf(partOf(p, 10, 20, 64, 64)), [1390, 680]); assert.equal(perPixel(p), perPixel(e));
  const half = eyeAt(p, 0.5); near(middleOf(half), [700, 350], 1e-9, 'half as large'); assert.ok(Math.abs(perPixel(half) - 2 * perPixel(e)) < 1e-12);
});

test('the camera of a picture is the map\'s own: from any side, turned on the screen, and on a flat chart', () => {
  for (const c of [{ lon: -60, lat: 28, zoom: 0 }, { lon: 100, lat: -12, zoom: 3.2, target: [-22000, 9000, 0] as [number, number, number] }, { lon: 0, lat: 89.9, zoom: 1, rotation: 40 }]) for (const flat of [false, true]) {
    const v = makeSpaceView({ ...spaceCamera(), rotation: 0, ...c }, 1916, 1118, RADIUS * LY, flat, FAR_OFF), a = eyeOf(v, 1, LY).eye, b = eyeOfShot(shotOf(v, 1), LY);
    for (const k of ['right', 'up', 'forward'] as const) near(a[k], b[k], 1e-6, k);
    near([a.distance, a.focal, a.width, a.height], [b.distance, b.focal, b.width, b.height], 1e-3 * a.focal, 'lens'); near(a.target, b.target, 1e-4 * perPixel(a) * 1000, 'target'); assert.equal(!!a.chart, !!b.chart); assert.equal(b.sky, undefined);
  }
});

test('a film\'s near lens looks at the galaxy\'s plane, and has only the map\'s share of the sky', () => {
  const R = RADIUS * LY; let was = Infinity;
  for (const t of [0, 0.35, 0.5, 0.62]) {
    const e = eyeOfShot(shotOf(makeSpaceView(filmCamera('through', spaceCamera(), t, R), 1920, 1080, R, false, CAMERA_DISTANCE), 1), LY);
    assert.ok(Math.abs(e.target[2]) < 1e-6, `at ${t} it looks at ${e.target}`); assert.ok(e.distance < was, 'nearer and nearer'); was = e.distance; assert.ok(Math.abs(e.sky! - (CAMERA_DISTANCE / FAR_OFF) ** 2) < 1e-9);
    // (its finer pieces: all those before the eye that the picture shows, none behind it)
    const list = shownPieces(e, 1, WARP, 400), side = sideAt(1), eye = e.target.map((v, i) => v - e.distance * e.forward[i]);
    for (const [x, y] of list) assert.ok([0, 1, 2, 3].some((n) => ((-EXT + (x + (n & 1)) * side - eye[0]) * e.forward[0] + (-EXT + (y + (n >> 1)) * side - eye[1]) * e.forward[1] + (0.2 * Math.sign(-e.forward[2]) - eye[2]) * e.forward[2]) > 0), `${x},${y} lies behind the eye`);
    const at = [0, 1].map((i) => Math.floor((e.target[i] + EXT) / side)); if (Math.hypot(e.target[0], e.target[1]) < 18) assert.ok(list.some(([x, y]) => x === at[0] && y === at[1]), 'the piece it looks at');
  }
});

test('a small picture begun of the map\'s own galaxy gives it back when the map or a render wants it, and is made of one of its own if the map has none any more (D3030)', async () => {
  const mine = { key: 'mine', whole: false, next: null, lent: false, now: null, share: 0 }, said: string[] = []; let turns = 0, lentAt = 0;
  const host = { allow: () => 0, sent: () => undefined, turn: async () => { turns++; await new Promise((r) => setTimeout(r, 0)); }, unit: () => 1, check: () => undefined };
  const small = new Small6({ gl: { isContextLost: () => true }, free: () => undefined } as unknown as Card6, host as unknown as ConstructorParameters<typeof Small6>[1], (key) => { said.push(`made ${key}`); throw new Error('one of its own'); });
  const own = (lent: boolean) => { assert.equal(mine.lent, lent, 'it says rightly whether it has it'); if (lent) { lentAt = turns; assert.ok(small.borrows); return turns < 3 ? mine : 'soon'; } return turns < 3 ? mine : turns++ < 5 ? 'held' : null; };
  await assert.rejects(small.picture('its own', {} as never, {} as never, {} as never, {} as never, own as never), /one of its own/);
  assert.deepEqual(said, ['made its own']); assert.equal(lentAt, 3); assert.equal(mine.lent, false); assert.equal(small.borrows, false);
});

test('a large picture close in is cut so that the pieces of every part find room, as fine as its pixels ask for', () => {
  const n = new Near6(null as unknown as Card6, S, { warp: WARP } as unknown as Made6, () => { throw new Error('nothing is made'); }, 24, true), parts = (e: Eye6, most: number): Eye6[] => { const g = gridOf(e.width, e.height, most); return Array.from({ length: g.across * g.down }, (_, k) => partOf(e, (k % g.across) * g.w - 16, Math.floor(k / g.across) * g.h - 16, g.w + 32, g.h + 32)); };
  for (const [lat, zoom, W, H] of [[28, 0, 8192, 4780], [28, 3, 3832, 2236], [8, 2, 3832, 2236], [90, 4, 8192, 4780]]) {
    const e = eyeAt(longLens(lat, -60, zoom, 1916, 1118, [-2.9, -7.1, 0]), W / 1916), ways = [1024, 512, 256].map((m) => parts({ ...e, width: W, height: H }, m)), c = n.cut({ ...e, width: W, height: H }, ways);
    assert.ok(c.level > 0, 'finer than the whole galaxy\'s own cells'); assert.ok(ways[c.at].every((p) => shownPieces(p, c.level, WARP, 24).length <= 24), 'all find room');
    assert.ok(c.level === 5 || cellAt(c.level) <= perPixel(e), `lat ${lat}, zoom ${zoom}: level ${c.level}, a cell is ${(cellAt(c.level) / perPixel(e)).toFixed(2)} of a pixel`);
  }
});

test('whole views have pieces of the first level all over the galaxy, each in a picture of its own', () => {
  const n = new Near6(null as unknown as Card6, S, { warp: WARP } as unknown as Made6, () => { throw new Error('nothing is made'); }, 24, true), side = sideAt(1);
  assert.deepEqual(WIDE_PIECES.map(([x, y]) => layerOf(x, y)).sort((a, b) => a - b), Array.from({ length: 32 }, (_, i) => i), 'the thirty-two pictures, each once');
  // (all the gas there is lies in them; and they are what a view of all of it from above asks for)
  for (let i = 0; i < 3000; i++) { const r = 18.8 * Math.sqrt((i + 0.5) / 3000), a = 2.39996 * i, x = Math.floor((r * Math.cos(a) + EXT) / side), y = Math.floor((r * Math.sin(a) + EXT) / side); assert.ok(WIDE_PIECES.some((p) => p[0] === x && p[1] === y), `a place ${r.toFixed(1)} out`); }
  const above = longLens(90, -60, -0.2, 1916, 1118, [0, 0, 0]), names = (l: ReadonlyArray<readonly number[]>): string => l.map((p) => p.join()).sort().join(' '); assert.equal(names(shownPieces(above, 1, WARP, 400)), names(WIDE_PIECES));
  // a whole view asks for no finer ones, and lacks them all to begin with; without the setting it lacks nothing
  for (const lat of [90, 50, 28, 12]) { const e = longLens(lat, -60, 0.45, 1258, 830, [0, 0, 0]); assert.equal(n.wanted(e), null); assert.equal(n.stage(e), 0); assert.equal(n.lacks(e), 32); assert.equal(n.close(e, perPixel(e)), null, 'the whole galaxy\'s own cells until they are there'); }
  const off = new Near6(null as unknown as Card6, S, { warp: WARP } as unknown as Made6, () => { throw new Error('nothing is made'); }, 24, false), e = longLens(28, -60, 0.45, 1258, 830, [0, 0, 0]); assert.equal(off.stage(e), 2); assert.equal(off.lacks(e), 0);
});

test('a picture in the making keeps its own table of pieces, whatever other view is asked about before it is done (D3034)', () => {
  // (a card that keeps what each table was filled with)
  const held = new Map<object, string>(), gone = new Set<object>(), card = { gl: { RG32UI: 1 }, pic: () => { const p = {}; held.set(p, ''); return p; }, fill: (p: object, data: Uint32Array) => { held.set(p, data.join()); }, free: (...l: Array<object | undefined>) => { for (const p of l) if (p) gone.add(p); } };
  const n = new Near6(card as unknown as Card6, S, { warp: WARP, close: { deep: {} } } as unknown as Made6, () => { throw new Error('nothing is made'); }, 32, false), eye = (x: number, y: number, W = 1916, H = 1118): Eye6 => longLens(50, -60, 2.4, W, H, [x, y, 0]);
  const e = eye(4.29, 2.76), w = n.wanted(e)!; assert.ok(w.level === 2 && w.list.length > 8, `${w.list.length} pieces of level ${w.level}`);
  Object.assign(n as unknown as object, { store: {}, pieces: new Map(w.list.map(([x, y], layer) => [`2/${x}/${y}`, { level: 2, x, y, layer, used: 0 }])) });
  // what a finished picture is begun with; then, as a card is made ready for the next movement, two small looks from elsewhere, and a camera that goes on
  const mine = n.close(e, perPixel(e))!, was = held.get(mine.pages)!; assert.ok(was.length > 0);
  const others = [50, 4].map((lat) => { const { right, up, forward } = longLens(lat, 0, 0, 1, 1); return n.close({ ...e, width: 160, height: 96, right, up, forward }, perPixel(e))!; }), read = new Set([mine, ...others].map((c) => held.get(c.pages)));
  assert.ok(read.size > 1, 'another look asks for another table'); assert.ok(others.some((c) => c.corner.join() !== mine.corner.join()), 'which begins elsewhere');
  for (let k = 1; k <= 5; k++) n.close(eye(4.29 + 0.8 * k, 2.76), perPixel(e));
  assert.equal(held.get(mine.pages), was, 'the picture\'s own table is as it was'); const again = n.close(e, perPixel(e))!; assert.equal(again.pages, mine.pages); assert.equal(again.of, mine.of, 'the same set has the same name'); assert.deepEqual(again.corner, mine.corner);
  // there are never more than a few of them, and all of them go with the pieces
  for (let k = 0; k < 60; k++) n.close(eye(-6 + 0.2 * k, 1.5 + 0.1 * k), perPixel(e)); assert.ok(held.size <= SETS, `${held.size} tables`); n.rest(); assert.ok([...held.keys()].every((p) => gone.has(p)));
});

test('a film passes softly from one fineness to the next, and what would flicker hardly comes', () => {
  // sixty frames: the gas's pieces come at frame 20, finer ones at 26; the haze's step changes at 20 too, and for one frame at 40 they are gone
  const level = (i: number): number => (i < 20 || i === 40 ? 0 : i < 26 ? 1 : 2), step = (i: number): number => (i < 20 ? 0 : 1), over = 12;
  const at = (i: number) => softly({ level: level(i), step: step(i) }, Array.from({ length: 60 }, (_, j) => ({ level: level(j), step: step(j), off: j - i })).filter((a) => a.off && Math.abs(a.off) < over), over);
  const has = (i: number, k: 'level' | 'step', n: number): number => at(i).filter((d) => d[k] >= n).reduce((t, d) => t + d.share, 0);
  for (let i = 0; i < 60; i++) {
    const all = at(i); assert.ok(Math.abs(all.reduce((t, d) => t + d.share, 0) - 1) < 1e-9); assert.deepEqual([all[0].level, all[0].step], [level(i), step(i)], 'the finest first, and never finer than it asks for');
    for (const [k, n] of [['level', 1], ['level', 2], ['step', 1]] as const) assert.ok(i === 0 || Math.abs(has(i, k, n) - has(i - 1, k, n)) <= 1 / over + 1e-9, `by degrees (${k} ${n} at frame ${i})`);
  }
  assert.deepEqual(at(10), [{ level: 0, step: 0, share: 1 }]); assert.equal(at(33).length > 1, true); assert.equal(has(55, 'level', 2), 1);
  // the frames about one: within half a second, those of a film that loops from its end too, none where nothing moves
  const shot = (i: number) => ({ width: i }) as unknown as GalaxyShot, about = shotsAbout(shot, 1, 48, 24, true)!;
  assert.equal(about.over, 12); assert.equal(about.frames.length, 22); assert.deepEqual(about.frames.map((f) => f.shot.width).slice(0, 11), [38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 0]);
  assert.deepEqual(shotsAbout(shot, 1, 48, 24)!.frames.map((f) => f.off), [-1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]); assert.equal(shotsAbout(() => null, 5, 48, 24), undefined);
});
