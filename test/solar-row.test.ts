// The solar system side by side (D5000): no body on another in any look, size and spacing; the whole of it in view in a
// window of any shape, however it is turned; turned about its middle, or about what it is closed in on; its names.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gregorian } from '../src/core-time/index.ts';
import { SKY_PRESETS, DEFAULT_SKY, presetLook, type SkyLook } from '../src/space/sky-look.ts';
import { spaceScene, spaceReach } from '../src/space/scene.ts';
import { makeSpaceView, homeCamera, spaceCamera, cameraToBody, placeOf } from '../src/space/space-view.ts';
import { solarRow, solarRowOf, rowReach, rowRise, wholeRow, rowPivot, turnRow, followRow, rowLimits, fittedRow, fitRowScale, DEFAULT_SOLAR_ROW, NEW_SOLAR_ROW, type RowSizes, type RowSpacing, type SolarRow } from '../src/space/solar-row.ts';
import { placeRowNames, type RowDisc, type RowName } from '../src/space/row-names.ts';
import type { Star } from '../src/space/catalogue.ts';
import type { Camera } from '../src/render-engine/camera.ts';
import { selectHint } from '../src/ui/tools.ts';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';

const t = gregorian.fromCivil({ year: 2026, month: 12, day: 22 });
const SIZES: RowSizes[] = ['poster', 'true', 'styled', 'equal', 'compressed'], SPACINGS: RowSpacing[] = ['even', 'true', 'compressed'];
const photo = presetLook('photographic');

/** The pairs of bodies that touch: each taken as the ellipse it reaches (a photographed one round, Saturn with its rings). */
function touching(stars: Star[], look: SkyLook): string[] {
  const out: string[] = [];
  for (let i = 0; i < stars.length; i++) for (let j = i + 1; j < stars.length; j++) {
    const a = stars[i], b = stars[j], dx = a.x - b.x, dy = a.y - b.y, ra = a.radius!, rb = b.radius!;
    const wide = ra * rowReach(a.id, look, a.limb) + rb * rowReach(b.id, look, b.limb), high = (ra + rb) * rowRise(look);
    if ((look.photo && Math.hypot(dx, dy) < ra + rb) || (dx / wide) ** 2 + (dy / high) ** 2 < 1) out.push(`${a.name}/${b.name}`);
  }
  return out;
}

test('No overlapping: no body on another, whatever the look, the sizes, the spacing, the moons and both sliders', () => {
  let rows = 0;
  for (const p of SKY_PRESETS) for (const sizes of SIZES) for (const spacing of SPACINGS) for (const moons of ['none', 'all'] as const) for (const fitted of [true, false]) for (const [scale, gap] of [[1, 1], [0.1, 0.25], [10, 1], [2, 6], [3, 0.25]]) {
    const look = presetLook(p.id), row: SolarRow = { sizes, spacing, moons, chosen: [], scale, gap, apart: true, fitted };
    assert.deepEqual(touching(solarRow(t, row, look).cat.stars, look), [], JSON.stringify([p.id, row]));
    rows++;
  }
  assert.ok(rows > 7000);
});

test('No overlapping off: every body exactly at its place, and the sizes that fit touch nothing; a button on or off, kept with the row', () => {
  const off = { ...NEW_SOLAR_ROW, sizes: 'styled' as const, spacing: 'true' as const, moons: 'all' as const, apart: false };
  assert.ok(touching(solarRow(t, off, photo).cat.stars, photo).includes('Sun/Mercury'), 'the inner planets on the Sun, as true distances have them');
  const at = (r: SolarRow, id: number) => { const c = solarRow(t, r, photo).cat; return (c.byId.get(id)!.x - c.byId.get(0)!.x) / (c.byId.get(9)!.x - c.byId.get(0)!.x); };
  assert.ok(Math.abs(at(off, 3) - 1.00000261 / 39.48211675) < 1e-6, 'the Earth where its distance has it');
  for (const sizes of SIZES) for (const spacing of SPACINGS) {
    const r = { ...off, sizes, spacing, moons: 'none' as const };
    assert.deepEqual(touching(solarRow(t, { ...r, scale: fitRowScale(r, photo) }, photo).cat.stars.filter((s) => !s.dwarf), photo), [], `${sizes}, ${spacing}: the sizes that fit`);
  }
  assert.equal(solarRowOf({}).apart, true, 'on unless put off');
  assert.equal(solarRowOf({ apart: false }).apart, false);
});

test('a row kept from before keeps the sizes chosen for it; one nobody touched is as a new map\'s', () => {
  const old = solarRowOf({ sizes: 'true', spacing: 'true', moons: 'all', chosen: [], scale: 1.5, gap: 1 });
  assert.equal(old.fitted, false);
  // Jupiter 13 design pixels in radius at 1080 lines, times the look's size and the quarter photographed bodies are larger by.
  assert.ok(Math.abs(solarRow(t, old, photo).cat.byId.get(5)!.radius! - 13 * 1.5 * photo.size * 1.25 * (33 / (1080 * 0.46))) < 1e-9);
  // Told as a row whose sizes count from what fits, as the window shows it: the same picture.
  const told = fittedRow(old, photo), a = solarRow(t, old, photo).cat.stars, b = solarRow(t, told, photo).cat.stars;
  assert.equal(told.fitted, true);
  a.forEach((s, i) => assert.ok(Math.abs(s.x - b[i].x) < 1e-9 && Math.abs(s.radius! - b[i].radius!) < 1e-9, s.name));
  assert.deepEqual(solarRowOf({ sizes: 'poster', spacing: 'even', moons: 'none', chosen: [], scale: 1, gap: 1 }), NEW_SOLAR_ROW);
  assert.equal(solarRowOf({ sizes: 'poster', spacing: 'even', moons: 'none', chosen: [], scale: 1.2, gap: 1 }).fitted, false);
  // A row stored by this version and set back to 100 % stays its own.
  assert.equal(solarRowOf({ ...NEW_SOLAR_ROW, fitted: false }).fitted, false);
});

test('the whole row in view at home, in a window of any shape and however it is turned; the sliders end where a move still shows', () => {
  for (const sizes of SIZES) for (const spacing of SPACINGS) for (const moons of ['none', 'all'] as const) {
    const settings = { catalogue: 'solar' as const, radiusLy: 50, layout: 'side-by-side' as const, row: { ...NEW_SOLAR_ROW, sizes, spacing, moons }, look: photo }, scene = spaceScene(settings, t);
    for (const [w, h] of [[1328, 936], [1920, 1080], [600, 900], [2560, 700], [320, 240]]) for (const turn of [0, 35, 90, 180, -120]) {
      const cam = { ...homeCamera(spaceCamera(), true), rotation: turn }, view = makeSpaceView(cam, w, h, spaceReach(scene, w, h, turn), true);
      for (const s of scene.cat!.stars) {
        const p = view.project([s.x, s.y, s.z])!, r = s.radius! * view.scale;
        if (s.limb) continue;
        assert.ok(p[0] - r >= 0 && p[0] + r <= w && p[1] - r >= 0 && p[1] + r <= h, `${s.name} in view (${sizes}, ${spacing}, ${w} by ${h}, turned ${turn})`);
      }
      // (A poster's Sun: its edge in view, and only a strip of it where the row goes right across the view.)
      if (sizes === 'poster' && turn === 0) {
        const at = (id: number) => view.project(placeOf(scene.cat!.byId.get(id)!))![0], rim = at(0), end = at(8) + scene.cat!.byId.get(8)!.radius! * view.scale;
        assert.ok(rim > w * 0.02, `the Sun's edge at the left (${rim.toFixed(0)} of ${w})`);
        if (end > w * 0.9) assert.ok(rim < w * 0.12, `a strip of the Sun (${rim.toFixed(0)} of ${w})`);
      }
    }
    const row = settings.row, most = rowLimits(row, photo);
    assert.ok(most.scale >= 1 && most.gap <= 1, 'the size that fits and the spacing as made are within the sliders');
  }
});

test('turned by a drag: the whole row about its middle, staying whole; closed in on, about the body in the middle, which stays where it is', () => {
  const W = 1328, H = 936, scene = spaceScene({ catalogue: 'solar', radiusLy: 50, layout: 'side-by-side', row: { ...NEW_SOLAR_ROW, moons: 'all' }, look: photo }, t);
  const cat = scene.cat!, reach = (turn: number) => spaceReach(scene, W, H, turn), see = (c: Camera) => makeSpaceView(c, W, H, reach(c.rotation), true);
  const home = homeCamera(spaceCamera(), true);
  // Taken hold of at the right end and drawn a quarter round the middle: the row stands upright, whole, about the middle.
  const a = see(home), up = turnRow(home, a, rowPivot(a, cat, scene.orbits!), reach, W - 100, H / 2, W / 2, H / 2 + (W / 2 - 100));
  assert.ok(Math.abs(up.rotation - 90) < 1e-6 && !up.target && !up.zoom, `upright and whole (${up.rotation})`);
  assert.deepEqual(see(up).project([0, 0, 0])!.slice(0, 2).map((v) => Math.round(v)), [W / 2, H / 2]);
  // Closed in on Saturn, a little off the middle: Saturn stays under the same place, as large.
  const saturn = cat.byId.get(6)!, near: Camera = { ...home, zoom: 2.2, target: [saturn.x + 1, saturn.y - 0.6, 0] };
  const v = see(near), pivot = rowPivot(v, cat, scene.orbits!)!;
  assert.deepEqual(pivot, [saturn.x, saturn.y, saturn.z], 'about Saturn');
  for (const [x, y] of [[900, 700], [200, 100], [W / 2, 40]]) {
    const c = turnRow(near, v, pivot, reach, 1000, 468, x, y), w = see(c), p = v.project(pivot)!, q = w.project(pivot)!;
    assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6, `Saturn stays where it is (${Math.hypot(p[0] - q[0], p[1] - q[1])})`);
    assert.ok(Math.abs(w.scale / v.scale - 1) < 1e-9, 'as large as it was');
    assert.notEqual(c.rotation, near.rotation);
  }
  // Between two bodies: about the row's own line; far from all of it: about nothing in particular, the view's middle.
  const between = see({ ...home, zoom: 3, target: [(cat.byId.get(7)!.x + cat.byId.get(6)!.x) / 2 + 2, 0.4, 0] }), on = rowPivot(between, cat, scene.orbits!)!;
  assert.ok(Math.abs(on[1]) < 1e-9, 'on the row\'s line');
  assert.equal(rowPivot(see({ ...home, zoom: 5, target: [0, 60, 0] }), cat, scene.orbits!), null);
  // A poster's Sun has its middle far off: never turned about.
  const edge = see({ ...home, zoom: 3, target: placeOf(cat.byId.get(0)!) }), by = rowPivot(edge, cat, scene.orbits!);
  assert.ok(by && by[0] > cat.byId.get(0)!.x + cat.byId.get(0)!.radius! * 0.9, 'about the Sun\'s edge or what is beside it');
});

test('level is easy to come back to; the view kept as the row is laid out anew; a body brought to the middle no nearer than reads well', () => {
  const W = 1328, H = 936, look = photo, scene = spaceScene({ catalogue: 'solar', radiusLy: 50, layout: 'side-by-side', row: NEW_SOLAR_ROW, look }, t), reach = (turn: number) => spaceReach(scene, W, H, turn);
  const home = homeCamera(spaceCamera(), true), v = makeSpaceView(home, W, H, reach(0), true);
  assert.equal(turnRow(home, v, null, reach, W - 100, H / 2, W - 100, H / 2 + 8).rotation, 0, 'a hair\'s drag leaves it level');
  assert.ok(turnRow(home, v, null, reach, W - 100, H / 2, W - 100, H / 2 + 40).rotation > 2);
  // Its spacing changed while closed in on the Earth: the Earth stays in its place, as large in its own terms.
  const before = solarRow(t, NEW_SOLAR_ROW, look), after = solarRow(t, { ...NEW_SOLAR_ROW, gap: 2 }, look), earth = before.cat.byId.get(3)!;
  const near: Camera = { ...home, zoom: 3, target: [earth.x + 0.2, 0.1, 0] }, kept = followRow(near, before, after, W, H), moved = after.cat.byId.get(3)!;
  assert.ok(Math.abs(kept.target![0] - moved.x - 0.2) < 1e-9 && Math.abs(kept.target![1] - 0.1) < 1e-9, 'the Earth where it was in the view');
  assert.ok(Math.abs(wholeRow(after.fit, W, H) * 2 ** kept.zoom - wholeRow(before.fit, W, H) * 2 ** near.zoom) < 1e-9, 'at the same scale');
  assert.equal(followRow(home, before, after, W, H), home, 'seen whole, it stays whole');
  // Brought to: a body fills a third of the view at most; the Sun's edge is what is brought to, not its middle.
  for (const s of scene.cat!.stars) {
    const c = cameraToBody(home, s), w = makeSpaceView(c, W, H, reach(0), true);
    if (s.limb) { assert.ok(Math.abs(c.target![0] - (s.x + s.radius!)) < 1e-9, 'the Sun\'s edge'); continue; }
    assert.deepEqual(c.target, [s.x, s.y, s.z]);
    assert.ok(2 * s.radius! * w.scale < W * 0.4, `${s.name} not larger than reads well (${(2 * s.radius! * w.scale).toFixed(0)} px)`);
  }
});

test('names: by their bodies where they fit, else held out on lines of their own; none on another, on a line or on a body; those with no room left out', () => {
  const name = (id: number, more: Partial<RowName> = {}): RowName => ({ id, out: UP, w: 50, h: 16, lineW: 50, lineH: 16, off: 6, far: 20, ...more }), UP = [0, -1] as const, DOWN = [0, 1] as const, RIGHT = [1, 0] as const;
  const boxOf = (n: RowName, p: { x: number; y: number; held?: { hung: boolean } }) => { const w = p.held && !p.held.hung ? n.lineW : n.w, h = p.held && !p.held.hung ? n.lineH : n.h; return [p.x - w / 2, p.y - h / 2, p.x + w / 2, p.y + h / 2]; };
  const clear = (names: RowName[], discs: RowDisc[], placed: ReturnType<typeof placeRowNames>) => {
    const boxes = names.filter((n) => placed.has(n.id)).map((n) => ({ n, b: boxOf(n, placed.get(n.id)!) }));
    boxes.forEach(({ n, b }, i) => {
      for (const o of boxes.slice(i + 1)) assert.ok(b[2] <= o.b[0] || o.b[2] <= b[0] || b[3] <= o.b[1] || o.b[3] <= b[1], `${n.id} and ${o.n.id} apart`);
      for (const d of discs) if (d.id !== n.id) assert.ok(Math.hypot(Math.max(b[0] - d.x, 0, d.x - b[2]), Math.max(b[1] - d.y, 0, d.y - b[3])) >= d.r, `${n.id} off ${d.id}`);
    });
  };
  // Room enough: each over its own, its middle over the body's.
  const wide: RowDisc[] = [0, 1, 2].map((i) => ({ id: i, x: 100 + 100 * i, y: 200, r: 10 + 10 * i })), easy = placeRowNames([0, 1, 2].map((i) => name(i)), wide);
  for (const d of wide) { const p = easy.get(d.id)!; assert.ok(!p.held && p.x === d.x && Math.abs(p.y - (200 - d.r - 6 - 8)) < 1e-9); }
  // Five crowded together: all named, on poles one above the other; a sixth, apart, over its own.
  const near: RowDisc[] = [...[0, 1, 2, 3, 4].map((i) => ({ id: i, x: 100 + 14 * i, y: 200, r: 4 })), { id: 5, x: 400, y: 200, r: 30 }], names = near.map((d) => name(d.id)), crowded = placeRowNames(names, near, { w: 600, h: 400 });
  assert.equal(crowded.size, 6);
  assert.equal([...crowded.values()].filter((p) => p.held).length, 5 - [0, 1, 2, 3, 4].filter((i) => !crowded.get(i)!.held).length);
  assert.ok([...crowded.values()].filter((p) => p.held).length >= 4 && !crowded.get(5)!.held);
  clear(names, near, crowded);
  for (const [id, p] of crowded) if (p.held) assert.ok(Math.abs(p.held.from[0] - near[id].x) < 1e-9 && p.held.to[1] < p.held.from[1], 'the line goes up from its own body');
  // No taller than the picture; with no room in it, left out.
  const low = placeRowNames(names, near.map((d) => ({ ...d, y: 60 })), { w: 600, h: 400 });
  assert.ok(low.size < 6 && low.size > 1);
  for (const n of names) if (low.has(n.id) && low.get(n.id)!.held) assert.ok(boxOf(n, low.get(n.id)!)[1] >= 0);
  // A moon's name beside it, on its other side where a neighbour stands in the way, and left out where neither is free.
  const moons: RowDisc[] = [{ id: 1, x: 100, y: 100, r: 5 }, { id: 2, x: 130, y: 100, r: 5 }], beside = { out: RIGHT, far: 0, otherSide: true };
  const two = placeRowNames([name(1, beside), name(2, beside)], moons);
  assert.ok(two.get(1)!.other && two.get(1)!.x < 100 && !two.get(2)!.other && two.get(2)!.x > 130);
  assert.ok(!placeRowNames([name(1, beside), name(2, beside), name(3, beside)], [...moons, { id: 3, x: 70, y: 100, r: 5 }]).has(1));
  // Off Saturn's rings, not only off its ball.
  const ringed: RowDisc[] = [{ id: 6, x: 200, y: 200, r: 40, ring: { out: 2.3, flat: 0.32, turn: 0 } }, { id: 7, x: 280, y: 180, r: 3 }], off = placeRowNames([name(7, { out: DOWN, far: 0 })], ringed);
  assert.ok(!off.has(7), 'no name on the rings');
});

test('a held planet\'s realm takes in Saturn\'s rings and no huge circle; the hint at the bottom tells how the row is moved', () => {
  const cat = solarRow(t, { ...NEW_SOLAR_ROW, sizes: 'styled', moons: 'all' }, photo).cat, saturn = cat.byId.get(6)!, r = saturn.radius!;
  assert.equal(saturn.space!.length, 3);
  assert.ok(saturn.space!.every(([x, , round]) => Math.abs(x) + round < r * 2.3 + 6 && round < r + 6), 'three rounds along the rings');
  assert.ok(saturn.space!.some(([x, , round]) => x + round > r * 2.25), 'out to their edge');
  assert.ok(cat.stars.filter((s) => s.id !== 6).every((s) => s.space!.length === 1 && s.space![0][2] > s.radius!));
  assert.equal(solarRow(t, NEW_SOLAR_ROW, DEFAULT_SKY).cat.byId.get(6)!.space!.length, 1, 'no rings drawn: one round');
  const world = new World();
  cmd.seedProject(world, 'Hint');
  const sp = cmd.createSpaceMap(world, 'The solar system', 'solar').result;
  assert.match(selectHint(world, sp, 'map', true), /drag to move the row; right-drag .* to turn it/);
  assert.match(selectHint(world, sp, 'map'), /double-click a star to turn round it/, 'the orbits: as before');
});
