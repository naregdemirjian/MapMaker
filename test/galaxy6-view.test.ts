// Look 6 in the app's maps (D3011): the switch, the lens every view of a galaxy takes from one place, a kept render's lens.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_GALAXY, galaxyModel, type GalaxySettings } from '../src/space/galaxy.ts';
import { newDesign } from '../src/space/galaxy-design.ts';
import { DEFAULT_APPEARANCE, galaxyRenderOf, type GalaxyRender } from '../src/space/galaxy-look.ts';
import { pictureView, pictureCamera } from '../src/space/galaxy-picture-view.ts';
import { birthGround, birthsOf, type GasMap } from '../src/space/galaxy6-births.ts';
import { foundation6 } from '../src/space/galaxy6-foundation.ts';
import { WHOLE, packed, type Born6 } from '../src/space/galaxy6-make.ts';
import { milkyWayPlan } from '../src/space/galaxy6-plan.ts';
import { SOFT } from '../src/space/galaxy6-soft.ts';
import { DRAFT, draws6, finesOf, galaxyLens, lensNote, look6, newMilkyWay, setLook6, TINY } from '../src/space/galaxy6-view-on.ts';
import { askGround, birthsWork, halves } from '../src/space/galaxy6-view-work.ts';
import { type Eye6, FAR_OFF, longLens, PLAIN_LOOK } from '../src/space/galaxy6-photo.ts';
import { RADIUS } from '../src/space/galaxy6-settings.ts';
import { SLICE_MOST } from '../src/space/galaxy-slices.ts';
import { Costs6 } from '../src/space/galaxy6-view-costs.ts';
import { exposureAt, eyeOf, follows, measured, placeIn, shownIn } from '../src/space/galaxy6-view-eye.ts';
import { View6 } from '../src/space/galaxy6-view.ts';
import { DEVELOP } from '../src/space/galaxy6-photo-tone.ts';
import { CAMERA_DISTANCE, makeSpaceView, widerSpace, type Vec3 } from '../src/space/space-view.ts';

/** The Milky Way of new maps. */
const MILKY_WAY: GalaxySettings = { ...DEFAULT_GALAXY, layout: 2 };
const CAM = { lon: -60, lat: 28, zoom: 0, rotation: 0, projection: 'equirectangular' as const };
/** What the software has before any test touches it. */
const AT_FIRST = look6();
beforeEach(() => setLook6(false));

test('as the software has it (D3015, D3029): new maps of the Milky Way and new galaxies of the studio have the new look; every one made before keeps its own (galaxy6-kept.test.ts walks them all)', () => {
  const invented: GalaxySettings = { ...DEFAULT_GALAXY, kind: 'invented', seed: 7 }, d = newDesign(invented, 5), studio: GalaxySettings = { ...invented, v: 2, design: d }, before: GalaxySettings = { ...studio, design: { ...d, gen: { ...d.gen, look: 5 } } };
  setLook6('shipped'); assert.deepEqual(look6(), AT_FIRST); assert.equal(look6()!.whole, WHOLE); assert.equal(look6()!.draft, DRAFT); assert.equal(look6()!.soft, SOFT);
  assert.deepEqual(newMilkyWay(), { layout: 2 }); for (const g of [{ ...DEFAULT_GALAXY, ...newMilkyWay() }, studio]) { assert.ok(draws6(g)); assert.equal(galaxyLens(g), FAR_OFF); }
  for (const g of [DEFAULT_GALAXY, invented, before, null, undefined]) { assert.equal(draws6(g), false); assert.equal(galaxyLens(g), CAMERA_DISTANCE); }
});

test('off, nothing is drawn by look 6 and every lens is the one of every map of space', () => {
  assert.deepEqual(newMilkyWay(), {});
  assert.equal(look6(), null); assert.equal(draws6(DEFAULT_GALAXY), false); assert.equal(galaxyLens(DEFAULT_GALAXY), CAMERA_DISTANCE); assert.deepEqual(lensNote(DEFAULT_GALAXY), {});
  assert.deepEqual(makeSpaceView(CAM, 1916, 1118, 60000, false, galaxyLens(DEFAULT_GALAXY)).eye, makeSpaceView(CAM, 1916, 1118, 60000).eye);
});

test('on: the Milky Way of every new map and the studio\'s own galaxies, seen by a long lens; not a Milky Way of before, nor a galaxy of the six settings alone', () => {
  setLook6(true);
  const old: GalaxySettings = { ...DEFAULT_GALAXY, kind: 'invented', seed: 7 }, studio: GalaxySettings = { ...old, v: 2, design: newDesign(old, 5) };
  assert.ok(draws6(MILKY_WAY)); assert.ok(draws6(studio)); assert.equal(draws6(DEFAULT_GALAXY), false); assert.equal(draws6(old), false); assert.equal(draws6(null), false);
  assert.equal(galaxyLens(MILKY_WAY), FAR_OFF); assert.equal(galaxyLens(old), CAMERA_DISTANCE); assert.equal(galaxyLens(undefined), CAMERA_DISTANCE); assert.deepEqual(lensNote(MILKY_WAY), { lens: FAR_OFF });
  setLook6('tiny'); assert.deepEqual(look6(), { soft: SOFT, ...TINY });
  // (D3020: a soft picture first for the studio's galaxies, not for the Milky Way, which has its picture from above meanwhile)
  assert.equal(finesOf(studio).soft, SOFT); assert.equal(finesOf(MILKY_WAY).soft, undefined); setLook6('tiny', 0); assert.equal(look6()!.quick, 0);
});

test('whatever the lens, what the eye circles is as large and as far across the picture', () => {
  const near = makeSpaceView(CAM, 1916, 1118, 60000), far = makeSpaceView(CAM, 1916, 1118, 60000, false, FAR_OFF);
  assert.equal(near.scale, far.scale); assert.deepEqual(near.project([0, 0, 0])!.map(Math.round), far.project([0, 0, 0])!.map(Math.round));
  // (across the line of sight alike; along it the long lens draws far and near nearly alike)
  const side: Vec3 = near.right.map((v) => v * 30000) as Vec3, behind: Vec3 = near.forward.map((v) => v * 30000) as Vec3;
  assert.ok(Math.abs(near.project(side)![0] - far.project(side)![0]) < 1e-6); assert.ok(Math.abs(far.project(behind)![2] - 1) < 0.04 && Math.abs(near.project(behind)![2] - 1) > 0.14);
});

test('the map\'s own view of a galaxy is the photograph\'s: a place lies where its star does', () => {
  setLook6(true);
  const R = galaxyModel(MILKY_WAY).radiusLy, ly = R / RADIUS, v = makeSpaceView({ ...CAM, lat: 40, lon: 25, zoom: 0.7, target: [5000, -9000, 200] }, 1600, 900, R, false, galaxyLens(MILKY_WAY)), e = longLens(40, 25, 0.7, 1600, 900, [5000 / ly, -9000 / ly, 200 / ly]);
  for (const p of [[-26670, 0, 0], [12000, 30000, -400], [0, 0, 5000]] as Vec3[]) {
    const q = p.map((c, i) => c / ly - e.target[i]), d = e.distance + q[0] * e.forward[0] + q[1] * e.forward[1] + q[2] * e.forward[2], s = e.focal / d, at = v.project(p)!;
    assert.ok(Math.abs(at[0] - (800 + s * (q[0] * e.right[0] + q[1] * e.right[1] + q[2] * e.right[2]))) < 1e-6); assert.ok(Math.abs(at[1] - (450 - s * (q[0] * e.up[0] + q[1] * e.up[1] + q[2] * e.up[2]))) < 1e-6);
  }
});

test('a kept render notes its lens, and what is drawn over it goes by that; none noted: as before', () => {
  const r: GalaxyRender = { file: 'x.png', width: 800, height: 450, camera: { lon: -60, lat: 28, zoom: 0, rotation: 0 }, shape: 's', appearance: DEFAULT_APPEARANCE, exposure: 1, samples: 4, at: '' };
  assert.equal(galaxyRenderOf(r)!.lens, undefined); assert.ok(!('lens' in galaxyRenderOf(r)!)); assert.equal(galaxyRenderOf({ ...r, lens: 15 })!.lens, 15); assert.equal(galaxyRenderOf({ ...r, lens: 'far' })!.lens, undefined);
  const at = (x: GalaxyRender, p: Vec3): number[] => pictureView(x, pictureCamera(), 800, 450, 60000).project(p)!.map((n) => Math.round(n * 100) / 100), p: Vec3 = [-26670, 8000, 0];
  assert.deepEqual(at(r, p), makeSpaceView(CAM, 800, 450, 60000).project(p)!.map((n) => Math.round(n * 100) / 100)); assert.deepEqual(at({ ...r, lens: 15 }, p), makeSpaceView(CAM, 800, 450, 60000, false, 15).project(p)!.map((n) => Math.round(n * 100) / 100));
});

test('the sizes a galaxy is made in divide one another as its making asks', () => {
  for (const f of [WHOLE, DRAFT, TINY.draft, TINY.whole]) { assert.equal(f.gas % f.warm, 0); assert.equal(f.gas % 768, 0); assert.equal(f.lights % 384, 0); assert.equal(f.warm % 2 + f.past % 2, 0); }
});

test('numbers at half their length are the nearest there are', () => {
  const v = [0, -0, 1, -2, 0.1, 65504, 65519.99, 65520, 1e9, -1e9, 6.1035e-5, 6e-5, 5.96e-8, 2.98e-8, 2.99e-8, 1e-9, 1 / 3, 1.00048828125, 1.00146484375, 2049, 2051, Infinity], h = halves(Float32Array.from(v));
  const back = (x: number): number => { const s = x & 0x8000 ? -1 : 1, e = (x >> 10) & 31, m = x & 1023; return e === 31 ? s * (m ? NaN : Infinity) : e ? s * 2 ** (e - 15) * (1 + m / 1024) : s * 2 ** -24 * m; };
  assert.deepEqual([...h].map(back), [0, -0, 1, -2, 0.0999755859375, 65504, 65504, Infinity, Infinity, -Infinity, 2 ** -14, 1007 * 2 ** -24, 2 ** -24, 0, 2 ** -24, 0, 0.333251953125, 1, 1.001953125, 2048, 2052, Infinity]);
  for (let i = 0; i < 3000; i++) { const x = Math.fround(Math.exp((i / 3000) * 40 - 30) * (i & 1 ? 1 : -1)); if (Math.abs(x) < 65504) assert.ok(Math.abs(back(halves(Float32Array.of(x))[0]) - x) <= Math.max(Math.abs(x) / 2048, 2 ** -25) * 1.0001, `${x}`); }
});

test('the workers\' part gives the clusters the making asks for, whole or two groups at a time', async () => {
  const { s: whole, courses } = milkyWayPlan(), s = { ...whole, births: { ...whole.births, clusters: 6000 } }, f = foundation6(s, courses, 128), kept = await askGround(s, courses, 128);
  assert.equal(kept.plan.length, 4 * 128 * 128); assert.deepEqual(kept.more, halves(f.more));
  const map = (n: number): GasMap => ({ n, a: Float32Array.from({ length: n * n }, (_, i) => { const k = 128 / n; return f.plan[4 * (Math.floor((Math.floor(i / n) + 0.5) * k) * 128 + Math.floor(((i % n) + 0.5) * k))]; }) });
  const now = map(192), past = Array.from({ length: 9 }, () => map(128)), w = birthsWork(s, Promise.resolve(kept)); [now, ...past].forEach((g, i) => w.early!(i, g));
  const two = await w.births(now, past) as Born6, one = packed(s, birthsOf(s, birthGround(s, f), now, past));
  assert.ok(one.n > 5000 && one.young > 100 && one.born > 0 && one.norm > 0); assert.deepEqual(two, one);
});

test('the photograph\'s camera is the map\'s own: turned on the screen, off the window\'s middle, on a flat chart', () => {
  const R = 60000, ly = R / RADIUS, cams = [{ ...CAM, lat: 40, lon: 25, zoom: 0.7, target: [5000, -9000, 200] as [number, number, number] }, { ...CAM, rotation: 33, lat: -12 }];
  const views = [...cams.map((c) => makeSpaceView(c, 1600, 900, R, false, 15)), widerSpace(makeSpaceView(cams[0], 1200, 700, R, false, 15), { left: 250, top: 20, right: 150, bottom: 180 }), makeSpaceView({ ...CAM, rotation: -20, zoom: 1, target: [3000, 2000, 0] }, 1600, 900, R, true)];
  views.forEach((v, n) => { for (const k of [1, 1.5]) {
    const { eye, at, w, h } = eyeOf(v, k, ly); assert.deepEqual([w, h], [v.width * k, v.height * k]);
    for (const p of [[-26670, 0, 0], [12000, 30000, -400], [0, 0, n === 3 ? 0 : 5000]] as Vec3[]) {
      const q = placeIn(eye, p.map((c) => c / ly) as unknown as Vec3), s = v.project(p)!; assert.ok(Math.abs(q[0] - at[0] - s[0] * k) < 0.03 && Math.abs(h - (q[1] - at[1]) - s[1] * k) < 0.03, `view ${n}: ${q[0] - at[0]}, ${h - q[1] + at[1]} against ${s[0] * k}, ${s[1] * k}`);
    }
  } });
  // (a flat chart has no sky behind it, as in every look)
  assert.deepEqual(views.map((v) => eyeOf(v, 1, ly).eye.chart ?? false), [false, false, false, true]);
});

test('the last picture follows the view: what lies in the disc stays where it is', () => {
  const now = longLens(30, 20, 0.5, 1600, 900, [2, -1, 0]), then = longLens(34, 12, 0.2, 800, 450, [1, 1, 0]), m = follows(now, then)!;
  const through = (x: number, y: number): [number, number] => { const q = [0, 1, 2].map((r) => m[r] * x + m[3 + r] * y + m[6 + r]); return [q[0] / q[2], q[1] / q[2]]; };
  for (const p of [[3, 4, 0], [-8, 2, 0], [0, 0, 0]] as Vec3[]) { const a = placeIn(now, p), b = placeIn(then, p), c = through(a[0], a[1]); assert.ok(Math.abs(c[0] * 800 - b[0]) < 1e-6 && Math.abs(c[1] * 450 - b[1]) < 1e-6); }
  const same = follows(now, now)!; assert.ok(Math.abs(same[0] / same[8] - 1 / 1600) < 1e-12 && Math.abs(same[6]) < 1e-9);
  // (from the side: moved and grown with the view)
  const side = longLens(0, 0, 0, 1600, 900), near = longLens(1, 3, 1, 1600, 900), s = follows(near, side)!; assert.ok(Math.abs(s[0] / s[8] - 0.5 / 1600) < 1e-9);
});

test('the stars counted for a view serve every later one that shows no more of the galaxy', () => {
  const wide = (e: Eye6, by = 1.25): Eye6 => ({ ...e, width: by * e.width, height: by * e.height });
  for (const [lat, zoom] of [[90, 0], [60, 2.5], [28, 1], [6, 3], [0, 4]]) {
    const e = longLens(lat, -60, zoom, 1258, 830, [3, -2, 0]), seen = (o: Eye6): boolean => shownIn(o, wide(e)), pc = e.distance / e.focal;
    assert.ok(seen(e) && !shownIn(wide(e), e), `${lat}, ${zoom}`);
    // (moved by a tenth of the picture, and by a fifth; turned a little; nearer; further off)
    const moved = (by: number): Eye6 => ({ ...e, target: e.target.map((v, i) => v + by * 1258 * pc * e.right[i]) as unknown as Vec3 });
    if (zoom >= 2.5) assert.ok(seen(moved(0.1)) && !seen(moved(0.2)), `${lat}, ${zoom}: moved`);
    assert.ok(seen(longLens(lat, -60, zoom + 0.5, 1258, 830, [3, -2, 0]))); if (zoom) assert.ok(!seen(longLens(lat, -60, zoom - 0.5, 1258, 830, [3, -2, 0])));
    // (every place of the disc in the later view was in the first one, if it says so)
    for (const o of [moved(0.1), moved(0.2), longLens(lat - 1, -58, zoom, 1258, 830, [3, -2, 0]), longLens(lat - 4, -45, zoom, 1258, 830, [3, -2, 0])]) if (seen(o)) {
      for (let x = -19; x <= 19; x += 0.5) for (let y = -19; y <= 19; y += 0.5) for (const z of [-0.5, 0, 0.5]) { const a = placeIn(o, [x, y, z]), b = placeIn(wide(e), [x, y, z]); if (a[0] > 0 && a[1] > 0 && a[0] < 1258 && a[1] < 830) assert.ok(b[0] >= 0 && b[1] >= 0 && b[0] <= 1.25 * 1258 && b[1] <= 1.25 * 830); }
    }
  }
  // (from far above all of it is seen)
  for (const e of [longLens(28, 0, 0, 1916, 1118), longLens(0, 0, 5, 1916, 1118)]) assert.ok(shownIn(e, longLens(90, 0, -2, 2000, 2000)));
});

/** A view at rest with a galaxy in hand, without a card: `worked` counts how often it went on with the making. */
function atRest(o: Record<string, unknown> = {}) {
  const now = {}, g = { key: 'a', error: null as unknown, lent: false, whole: false, next: null, now, share: 0.31, done: 2 }, told = { worked: 0, pumped: 0 };
  const v = Object.assign(Object.create(View6.prototype) as object, {
    card: { gl: { isContextLost: () => true } }, host: { pump: () => { told.pumped++; } }, galaxy: g, wish: { key: 'a|1', tone: 't' }, is: { of: now, at: 7, tone: 't', key: 'a|1', samples: 99, far: 99 }, was: null, job: null, parked: null, saw: '',
    looked: 0, changed: -1e9, since: -1e9, lasts: 0, slides: 0, asked: -1e9, leave: () => undefined, work: () => { told.worked++; }, pacer: { barred: false }, ...o,
  }) as unknown as Pick<View6, 'rested'> & { waits: (now: number, held: boolean) => number; saw: string; told: (now: number) => string; away: ReturnType<typeof setTimeout>; is: { at: number } };
  v.saw = v.told(performance.now()); return { v, g, told };
}

test('a map at rest whose galaxy is still being made asks for a frame only when there is something new (D3030)', () => {
  const { v, g, told } = atRest(), ask = (held = false): number => { const ms = v.waits(performance.now(), held); clearTimeout(v.away); return ms; };
  assert.ok(ask() > 0 && told.worked === 1 && told.pumped === 1, 'the making goes on as after a frame'); assert.ok(ask(true) > 0 && told.worked === 1, 'not while another picture has the card');
  g.share = 0.34; assert.ok(ask() > 0, 'a little further on is nothing to tell'); g.share = 0.36; assert.equal(ask(), 0, 'the line at the foot goes on'); v.saw = v.told(performance.now()); assert.ok(ask() > 0);
  v.is.at++; assert.equal(ask(), 0, 'a new picture is shown'); v.saw = v.told(performance.now()); g.whole = true; assert.equal(ask(), 0, 'so is that all is done');
  v.saw = v.told(performance.now()); g.error = new Error('no'); assert.equal(ask(), 0, 'and that it cannot be');
});

test('without a graphics card nothing is made for a map while it is being opened, and its picture is taken before the card gets more to do (D3030)', () => {
  // (otherwise the page stands still, taking its picture, until the card has done that too: 0.4 s at the click on Use this galaxy)
  const canvas = {}, seen = { canvas: canvas as object, fresh: true }, plan = milkyWayPlan(), at = atRest({ soft: true, canvas, mapped: 0, sized: -1e9, owes: false, coming: null, shelveSoon: () => undefined, show: () => seen }), { told } = at;
  Object.assign(at.g, { aim: () => undefined, plan }); const v = at.v as unknown as Record<'changed' | 'sized' | 'later', number> & { soft: boolean; owns: boolean; smalls: boolean; view: View6['view'] };
  const drawn = (w: number, h: number, lon = -60): number => { const n = told.worked; v.view('a', () => plan, { draft: DRAFT, whole: DRAFT, quick: 0 }, PLAIN_LOOK, makeSpaceView({ ...CAM, lon }, w, h, 60000, false, 15), 1, false, performance.now()); clearTimeout(at.v.away); return told.worked - n; }, later = (): void => { v.changed -= 200; v.sized -= 200; };
  assert.equal(drawn(800, 600), 0, 'just opened'); assert.equal(drawn(1258, 830), 0, 'the window laid out'); assert.equal(drawn(1258, 830), 0); later();
  assert.equal(drawn(1258, 830), 0, 'at rest, its picture still on the card\'s canvas: that first'); assert.ok(v.later > 0 && v.later < 20, 'and the work a moment after'); assert.ok(at.v.waits(performance.now(), false) > 0 && told.worked === 1); clearTimeout(at.v.away);
  seen.canvas = {}; assert.equal(drawn(1258, 830), 1, 'a picture that lies on a sheet waits for nothing'); assert.equal(drawn(1258, 830, -50), 1, 'a view that is turned has its pictures made at once');
  later(); assert.equal(drawn(1400, 900, -50), 0, 'a window drawn larger'); Object.assign(v, { soft: false, owns: true, smalls: true, card: { gl: { isContextLost: () => true }, ahead: () => undefined } }); assert.equal(drawn(900, 700, -50), 1, 'a graphics card does all this meanwhile');
});

test('without a graphics card a view that moves is shown first and worked for after, no view is drawn twice, and a hand that goes on and on has new pictures all the same (D3031)', async () => {
  const canvas = {}, seen = { canvas, fresh: true }, plan = milkyWayPlan(), { v, g, told } = atRest({ soft: true, canvas, mapped: 0, sized: -1e9, owes: false, small: false, worked: performance.now(), coming: null, pause: 140, shelveSoon: () => undefined, show: () => seen }), w = v as unknown as Record<'worked' | 'changed' | 'sized' | 'later', number> & { owes: boolean; small: boolean; was: object | null; view: View6['view']; after: ReturnType<typeof setTimeout> | undefined };
  Object.assign(g, { aim: () => undefined, plan }); let lon = -60; const turned = (): number => { const n = told.worked; w.view('a', () => plan, { draft: DRAFT, whole: DRAFT, quick: 0 }, PLAIN_LOOK, makeSpaceView({ ...CAM, lon: (lon += 2) }, 1258, 830, 60000, false, 15), 1, false, performance.now()); clearTimeout(v.away); return told.worked - n; }, ask = (): number => { const ms = v.waits(performance.now(), false); clearTimeout(v.away); return ms; };
  w.sized = -1e9; turned(); w.sized = -1e9; clearTimeout(w.after); w.after = undefined; w.owes = false; v.saw = v.told(performance.now());
  assert.equal(turned(), 0, 'the page takes the picture first'); const n = told.worked; await new Promise((r) => { setTimeout(r, 30); }); assert.equal(told.worked, n + 1, 'then the work goes on by itself');
  assert.ok(w.later > 0 && w.later < 20 && ask() > 0 && ask() < 20, 'nothing new: no frame, and it is asked again soon'); v.is.at++; assert.equal(ask(), 0, 'a new picture is shown'); v.saw = v.told(performance.now()); w.was = {}; assert.equal(w.later, 0, 'one passes into the next: a frame for each step of that'); w.was = null;
  w.worked = performance.now(); assert.deepEqual([turned(), turned(), turned()], [0, 0, 0], 'steps close upon each other: each is shown at once'); w.worked -= 100; assert.equal(turned(), 1, 'but not without end'); clearTimeout(w.after); w.after = undefined;
  // (its small pictures lie on a canvas as small as they are: at rest a large one is wanted)
  w.owes = false; v.saw = v.told(performance.now()); w.small = true; assert.ok(ask() > 0); w.changed -= 200; assert.equal(ask(), 0, 'come to rest'); w.small = false; clearTimeout(w.after);
});

test('the map waits a frame of the screen while the card is behind with a moving galaxy, so that nothing laid over it runs ahead of it (D3031)', () => {
  let many = 2, late = 0; const now = performance.now(), v = Object.assign(Object.create(View6.prototype) as object, { is: { live: true }, lived: now - 17, changed: now, gap: 1000 / 60, idle: 3, behind: -1e9, asked6: false, way: { many: () => many }, pacer: { late: () => { late++; } } }) as unknown as { early: boolean; lived: number; asked6: boolean; behind: number; changed: number; is: { live: boolean } };
  assert.ok(v.early && v.early, 'two frames still to do'); assert.equal(late, 1, 'told once for a frame of the screen'); many = 1; assert.equal(v.early, false, 'one of them is done'); many = 2;
  v.lived = now - 1000; assert.equal(v.early, false, 'not for ever'); v.lived = now - 17; v.behind = -1e9; v.changed = now - 60; assert.ok(v.early && late === 1, 'a camera that stands: no word to the pace'); v.changed = now;
  v.asked6 = true; assert.equal(v.early, false, 'a test\'s own way'); v.asked6 = false; v.is.live = false; assert.equal(v.early, false, 'a picture at rest'); v.is.live = true; many = 0; v.lived = performance.now(); assert.ok(v.early, 'one was made for this very frame');
});

test('a camera stands still only once the hand\'s next step is long overdue: no larger frame slips in between two steps (D3031)', () => {
  const v = Object.assign(Object.create(View6.prototype) as object, { changed: 0, gap: 1000 / 60, idle: 2 }) as unknown as { gap: number; idle: number; stands: (now: number) => boolean };
  assert.ok(!v.stands(35) && v.stands(45), 'a mouse that tells of itself sixty times a second'); v.gap = 8; assert.ok(!v.stands(29) && v.stands(30), 'one that does so more often'); v.gap = 30; assert.ok(!v.stands(70) && v.stands(80), 'a slow hand'); v.gap = 80; assert.ok(!v.stands(89) && v.stands(90), 'never longer than that'); v.idle = 1; assert.ok(!v.stands(500), 'a page held up for half a second has yet to hear of the next step');
});

test('let go of, it gets as many full frames as give every pixel its ray, eight at the most, and no more than three once an eighth of a second is over (D3031)', () => {
  const v = Object.assign(Object.create(View6.prototype) as object, { stills: 0, stood: 0, fills: 4 }) as unknown as { stills: number; fills: number; sharpens: (now: number) => boolean }, runs = (ms: number, fills: number): number => { v.fills = fills; for (v.stills = 0; v.sharpens(v.stills * ms); v.stills++); return v.stills; };
  assert.deepEqual([runs(16, 4), runs(16, 9), runs(16, 64), runs(33, 9), runs(60, 9), runs(400, 9)], [4, 8, 8, 4, 3, 3]);
});

test('a small picture is taken of the map\'s own galaxy once that is finished and at rest, and gives way to the map (D3030)', () => {
  const { v, g } = atRest({ looked: 1e12 }); assert.equal(v.rested('a'), 'soon', 'still being made'); assert.equal(v.rested('b'), null, 'the map has another');
  g.whole = true; assert.equal(v.rested('a'), g); g.lent = true; assert.equal(v.rested('a'), 'soon', 'a render has it'); assert.equal(v.rested('a', true), g, 'its own to go on with');
  Object.assign(v, { wish: { key: 'a|2', tone: 't' } }); assert.equal(v.rested('a', true), 'soon', 'the map was moved: it goes back');
  g.lent = false; Object.assign(v, { looked: -1e9 }); assert.equal(v.rested('a'), null, 'a map no longer looked at is not waited for'); g.error = new Error('no'); assert.equal(v.rested('a'), null);
});

test('the exposure of a small picture is the developing\'s own, and goes smoothly between the heights it is measured at', () => {
  // (a bright middle on a faint disc)
  const w = 120, h = 80, a = new Float32Array(w * h * 4); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const r = Math.hypot(i - 60, j - 40), v = 2 * Math.exp(-r / 14) + 60 * Math.exp(-((r / 5) ** 2)); a.set([v, v, v, 0.3 * Math.exp(-r / 20)], 4 * (j * w + i)); }
  const m = measured(a, w, h); assert.ok(m.level > 0.2 && m.level < 3); assert.ok(m.share >= DEVELOP.least && m.share < 1);
  const met = { level: [1, 1.2, 1.5, 2, 2.2, 2.4], share: [0.5, 0.5, 0.6, 0.7, 0.8, 0.8] }; assert.deepEqual(exposureAt(met, longLens(90, 0, 0, 10, 10)), { level: 2.4, share: 0.8 });
  let was = exposureAt(met, longLens(-90, 0, 0, 10, 10)).level; for (let l = -90; l <= 90; l += 0.5) { const x = exposureAt(met, longLens(l, 0, 0, 10, 10)).level; assert.ok(Math.abs(Math.log(x / was)) < 0.03); was = x; }
});

test('what a kind of work costs is learned from the work\'s own time: a slow page neither makes the slices small nor hides that one is much too large', () => {
  // (slices of 40 ms by the book; a unit truly costs 0.002 ms; the page's frame takes 75 ms and falls into each)
  const run = (c: Costs6<'rays' | 'stars'>, n: number, page: number, true_: number): number => { let units = 0; for (let i = 0; i < n; i++) { units = Math.max(1, Math.floor(40 / c.unit('stars'))); c.learn([{ kind: 'stars', est: units * c.unit('stars'), units }], page + units * true_, page ? 1.3 * page : 0); } return units; };
  const c = new Costs6({ rays: 0.01, stars: 0.002 }); assert.equal(run(c, 200, 75, 0.002), 20000); assert.equal(c.unit('stars'), 0.002);
  // (at rest the true cost is found from a first guess ten times too dear, and from one ten times too cheap)
  for (const guess of [0.02, 0.0002]) { const d = new Costs6({ rays: 0.01, stars: guess }); run(d, 30, 0, 0.002); assert.ok(Math.abs(d.unit('stars') / 0.002 - 1) < 0.35, `${guess}: ${d.unit('stars')}`); }
  // (a view that moves from the start: a guess far too cheap is seen through at once, one too dear as soon as a slice is over sooner than it should be)
  const e = new Costs6({ rays: 0.01, stars: 0.00002 }); run(e, 3, 75, 0.002); assert.ok(e.unit('stars') > 0.0015 && e.unit('stars') < 0.0022, `${e.unit('stars')}`);
  const f = new Costs6({ rays: 0.01, stars: 0.02 }); f.learn([{ kind: 'stars', est: 40, units: 2000 }], 6, 20); assert.ok(f.unit('stars') < 0.007);
});

test('a graphics card whose slices take a beat of the screen whatever is in them (D3031): they grow till their work is seen, and none is far too long', () => {
  // (as long as GitHub's Mac was seen to take over nearly empty ones; a galaxy from the side: a ray truly costs 0.000006 ms in the sky, up to forty times that in the disc; a frame of the page falls into every third)
  let seed = 7; const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647, idle = [3.7, 5.7, 6.1, 10, 11.4, 11.8, 14.7, 15.4, 15.8, 16, 16.4, 16.9, 17.4, 17.5, 18.2, 19.7, 20.1, 21.7];
  const picture = (c: Costs6<'rays' | 'stars'>): { slices: number; most: number } => { let slices = 0, most = 0; for (let at = 0; at < 2.1e6;) { const units = Math.min(Math.max(Math.floor(24 / c.unit('rays')), 1), 2.1e6 - at), x = (at + units / 2) / 2.1e6, work = units * (x < 0.38 || x > 0.62 ? 6e-6 : 6e-6 + 2.5e-4 * Math.sin((Math.PI * (x - 0.38)) / 0.24) ** 0.5), page = rnd() < 0.3; c.learn([{ kind: 'rays', est: units * c.unit('rays'), units }], work + idle[Math.floor(rnd() * idle.length)] + (page ? 16 * rnd() : 0), page ? 21.7 : 0, 0); at += units; slices++; most = Math.max(most, work); } return { slices, most }; };
  const card = new Costs6<'rays' | 'stars'>({ rays: 1e-3, stars: 6e-5 }, true), soft = new Costs6<'rays' | 'stars'>({ rays: 1e-3, stars: 6e-5 }), a = picture(card), b = picture(soft), again = picture(card);
  assert.ok(a.slices < 0.6 * b.slices, `${a.slices} slices, ${b.slices} by the rule without a card`); assert.ok(again.slices < 20, `${again.slices} slices`); assert.ok(Math.max(a.most, again.most) < SLICE_MOST, `${a.most} and ${again.most} ms`);
});

test('on a busy computer the slices of a galaxy do not shrink without end, and one truly dear is still cut small (D3030)', () => {
  // (slices of 24 ms by the book; a star truly costs 0.001 ms; `wait`: how long the card is busy elsewhere before it begins; `look`: how far apart the page's looks at it are)
  let seed = 5; const rnd = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const run = (c: Costs6<'rays' | 'stars'>, n: number, wait: () => number, look: () => number, cost = 0.001): number[] => Array.from({ length: n }, () => {
    const units = Math.max(1, Math.floor(24 / c.unit('stars'))), begins = wait(), ends = begins + units * cost; let t = 0, waited = 0, begun = 0, busy = 0;
    for (;;) { t += look(); if (!begun) { if (t < begins) { waited = t; continue; } begun = t; } if (t >= ends) break; busy = t; }
    c.learn([{ kind: 'stars', est: units * c.unit('stars'), units }], t - waited, 0, Math.max(0, busy - begun)); return units;
  }), fresh = () => new Costs6<'rays' | 'stars'>({ rays: 0.01, stars: 0.002 }), middle = (a: number[]): number => [...a].sort((x, y) => x - y)[a.length >> 1];
  const often = () => 4 + rnd(), seldom = () => 4 + 60 * rnd() ** 2, long = () => 10 + 90 * rnd();
  const rest = middle(run(fresh(), 600, rnd, often).slice(100)); assert.ok(rest > 15000 && rest < 50000, `at rest ${rest}`);
  const card = middle(run(fresh(), 600, long, often).slice(100)); assert.ok(card > 0.7 * rest, `the card busy elsewhere: ${card} of ${rest}`);
  const page = run(fresh(), 600, rnd, seldom).slice(100); assert.ok(middle(page) > 0.15 * rest && middle(page.slice(-100)) > 0.15 * rest, `the page busy: ${middle(page.slice(-100))} of ${rest}`);
  // (where stars lie ten times as close: at most three slices are too long, on a busy card too)
  for (const wait of [rnd, long]) { const c = fresh(); run(c, 100, wait, often); const dense = run(c, 40, wait, often, 0.01).map((u) => 0.01 * u); assert.ok(dense.slice(3).every((ms) => ms < 100), `${dense.slice(0, 6).map(Math.round)}`); }
});
