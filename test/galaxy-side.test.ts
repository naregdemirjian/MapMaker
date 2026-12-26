// The Galaxy Studio's side view (step 13a, D919; the plan D488: Boxy from the side, Thick disc, Flare, Bent edges, Dust
// above the plane; L15, L16, L23, L33): kept only where set; the bent edges an S, the star systems riding them and no
// other system moving; the flare and the peanut keeping the light seen from above; the two starts seen from the side.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawnModel, galaxyLookOf, heldMoves, type GalaxySettings } from '../src/space/galaxy.ts';
import { newDesign, designOf, designProblems, designSet, shapeKeyOf, type GalaxyDesign } from '../src/space/galaxy-design.ts';
import { twinOf } from '../src/space/galaxy-links.ts';
import { applyStart, SIDE_STARTS, SOMBRERO_START, startById } from '../src/space/galaxy-starts.ts';
import { studioShape } from '../src/space/galaxy-shape.ts';
import { rideCatalogue, homeAt, placeSystem } from '../src/space/galaxy-ride.ts';
import { volumeParams } from '../src/space/galaxy-content.ts';
import { DEFAULT_APPEARANCE } from '../src/space/galaxy-look.ts';
import { flareAt, LIFT_PER, peanutLight, SIDE_DEFAULTS, sideOf, warpHeight, warpZ, WARP_FROM, WARP_WAY } from '../src/space/galaxy-side.ts';
import { QUICK4_FS, QUICK5W_FS, QUICK5WS_FS, STARS5W_VS, VOLUME4_FS, VOLUME5W_FS, VOLUME5WS_FS } from '../src/space/galaxy-glsl.ts';
import { galaxyOption } from '../src/space/galaxy-options.ts';

const SIX = { kind: 'invented' as const, seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };
const of = (d: GalaxyDesign): GalaxySettings => ({ ...SIX, v: 2, design: d });
const fresh = () => newDesign(SIX, 1);

test('a galaxy as before keeps no side dial: its shape\'s key and model unchanged; set back to their defaults, the same (D919)', () => {
  const d0 = fresh();
  assert.equal(studioShape(d0).side, undefined);
  assert.equal(sideOf({}), undefined);
  let d = d0;
  for (const k of ['boxy', 'thick', 'flare', 'warp', 'lifted'] as const) d = designSet(d, k, SIDE_DEFAULTS[k]);
  assert.equal(shapeKeyOf(of(d)), shapeKeyOf(of(d0)), 'every side dial at its default: the same shape');
  assert.equal(studioShape(d).side, undefined);
  // (Each one set: its own key, and the model keeps it.)
  for (const [k, v] of [['boxy', 1], ['thick', 0.4], ['flare', 2], ['warp', 4], ['lifted', 0.9]] as const) {
    const x = designSet(d0, k, v);
    assert.notEqual(shapeKeyOf(of(x)), shapeKeyOf(of(d0)), k);
    assert.equal(studioShape(x).side![k], v, k);
  }
  // (Kept and read back, held on their tracks.)
  const w = designSet(designSet(d0, 'flare', 2.5), 'warp', 6);
  assert.deepEqual(designProblems(w, SIX), []);
  const read = designOf(JSON.parse(JSON.stringify({ ...w, dials: { ...w.dials, warp: 99, flare: 0 } })), SIX);
  assert.equal(read.dials.warp, galaxyOption('warp')!.max);
  assert.equal(read.dials.flare, 1);
});

test('the bent edges: an S, flat inside half the radius, the warp\'s angle\'s height at the edge; the flare thicker towards the edge (D919)', () => {
  const R = 60000, A = warpHeight(4, R);
  assert.ok(Math.abs(A - Math.tan((4 * Math.PI) / 180) * R) < 1e-6);
  assert.equal(warpZ(0, R, R, 0), 0);
  assert.equal(warpZ(4, R, WARP_FROM * R * 0.99 * WARP_WAY[0], WARP_FROM * R * 0.99 * WARP_WAY[1]), 0, 'flat inside');
  const tip = warpZ(4, R, R * WARP_WAY[0], R * WARP_WAY[1]);
  assert.ok(Math.abs(tip - A) < 1e-6, 'its tip at the edge as high as the angle says');
  assert.ok(Math.abs(warpZ(4, R, -R * WARP_WAY[0], -R * WARP_WAY[1]) + A) < 1e-6, 'down on the other side');
  assert.ok(Math.abs(warpZ(4, R, -R * WARP_WAY[1], R * WARP_WAY[0])) < 1e-6, 'level across');
  assert.equal(flareAt(2, R, 0.3 * R), 1);
  assert.ok(Math.abs(flareAt(2, R, 1.05 * R) - 2) < 1e-9 && flareAt(2, R, 0.7 * R) > 1 && flareAt(2, R, 0.7 * R) < 2);
});

test('the star systems ride the bent edges, lifted as the disc is where they are drawn; without them none moves (D919)', () => {
  const d0 = fresh(), m0 = studioShape(d0), c0 = rideCatalogue(m0, d0);
  // (Every side dial but the edges set: no system moves at all.)
  const flat = designSet(designSet(designSet(designSet(d0, 'boxy', 1), 'thick', 0.4), 'flare', 3), 'lifted', 1);
  assert.deepEqual(rideCatalogue(studioShape(flat), flat).stars, c0.stars);
  const d = designSet(d0, 'warp', 4), m = studioShape(d), c = rideCatalogue(m, d);
  assert.equal(c.stars.length, c0.stars.length);
  let moved = 0;
  for (let i = 0; i < c.stars.length; i++) {
    const a = c0.stars[i], b = c.stars[i];
    assert.equal(b.id, a.id); assert.equal(b.name, a.name);
    assert.equal(b.x, a.x); assert.equal(b.y, a.y);
    assert.ok(Math.abs(b.z - a.z - warpZ(4, m.radiusLy, a.x, a.y)) < 1e-6, `${a.id} lifted as the disc there`);
    if (Math.abs(b.z - a.z) > 1) moved++;
  }
  assert.ok(moved > 0 && moved < c.stars.length, `the outer ones ride it (${moved} of ${c.stars.length})`);
  // (Home put on bent edges: where it is, back on the flat disc it rides.)
  const far = c.stars.find((s) => Math.hypot(s.x, s.y) > 0.8 * m.radiusLy && s.id !== 0)!;
  const h = homeAt(m, d, [far.x, far.y, far.z]), home = placeSystem(m, h, 0);
  assert.ok(Math.hypot(home.p[0] - far.x, home.p[1] - far.y) < 50, 'home where it was put');
  const homeDrawn = rideCatalogue(m, h).stars[0];
  assert.ok(Math.abs(homeDrawn.z - far.z) < 50, 'and as high, riding the edges');
});

test('drawn: every galaxy of look 5 with the side view\'s numbers (today\'s at their defaults: the thick disc as before, the threads a new look); the flare and the peanut keep the light seen from above (D919)', () => {
  const mw = volumeParams(drawnModel({ kind: 'milkyway', seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true }), DEFAULT_APPEARANCE, 5);
  assert.ok(mw.side, 'the Milky Way drawn with the side view');
  assert.equal(mw.side!.side[0], 0, 'no bent edges');
  assert.equal(mw.side!.side2[0], 1, 'no flare');
  assert.equal(mw.side!.side2[3], SIDE_DEFAULTS.lifted * LIFT_PER, 'threads of dust');
  assert.equal(mw.thick[0], 0.14, 'the thick disc as before');
  // (L23: the threads follow star birth, its square root: a quarter of the new stars, half the threads.)
  const few = volumeParams(studioShape(designSet(fresh(), 'birth', 0.25)), DEFAULT_APPEARANCE, 5);
  assert.ok(Math.abs(few.side!.side2[3] - mw.side!.side2[3] * 0.5) < 1e-9);
  const old = volumeParams(drawnModel({ kind: 'milkyway', seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true }), DEFAULT_APPEARANCE, 4);
  assert.equal(old.side, undefined, 'look 4 (smooth and lens-shaped galaxies as before) without it');
  assert.equal(old.zMax, mw.zMax, 'the space the rays cross as before without edges or flare');
  // (The bent edges and the flare reach higher: the space the rays cross grows.)
  const w = volumeParams(studioShape(designSet(designSet(fresh(), 'warp', 4), 'flare', 2)), DEFAULT_APPEARANCE, 5);
  assert.ok(w.zMax > mw.zMax + w.side!.side[0] * 2);
  // (The peanut: the round middle's light moved into its lobes, as much in all.)
  const p = peanutLight(1, 1000, 8500, 2500);
  assert.ok(Math.abs(p.bulge - 0.4) < 1e-9 && p.lobes > 0);
  assert.deepEqual(peanutLight(0, 1000, 8500, 2500), { bulge: 1, lobes: 0 });
  const boxy = volumeParams(studioShape(designSet(fresh(), 'boxy', 1)), DEFAULT_APPEARANCE, 5), round = volumeParams(studioShape(fresh()), DEFAULT_APPEARANCE, 5);
  assert.ok(boxy.bulge[2] < round.bulge[2] && boxy.barI[3] > 0 && round.barI[3] === 0);
  // (The side programs: look 4's with the side view's parts; look 4's own untouched.)
  for (const src of [VOLUME5W_FS, QUICK5W_FS, VOLUME5WS_FS, QUICK5WS_FS, STARS5W_VS]) assert.ok(src.includes('warpAt(') && src.includes('threadsAt('));
  assert.ok(!VOLUME4_FS.includes('warpAt') && !QUICK4_FS.includes('u_side'));
  // (A lens-shaped galaxy with a side dial set is drawn by look 5's side programs; one without, by look 4 as before.)
  // (D920: as kept from step 8a, without the glow round it the kind works out now; D3025: nor the raised dust, thick disc and faintness its start gives now.)
  const lens0 = applyStart(fresh(), startById('lens')!), { halo: _h, haloSize: _s, lifted: _l, faint: _f, thick: _t, ...lensDials } = lens0.dials, lens = { ...lens0, dials: lensDials };
  assert.equal(galaxyLookOf(of(lens)), 4);
  assert.equal(galaxyLookOf(of(designSet(lens, 'warp', 3))), 5);
});

test('the starts seen from the side: dusty (NGC 891), a peanut and bent edges (NGC 4013); the Sombrero seen 6° above its plane (D919)', () => {
  assert.deepEqual(SIDE_STARTS.map((s) => s.id), ['ngc891', 'ngc4013']);
  for (const s of SIDE_STARTS) {
    const d = applyStart(fresh(), s);
    assert.equal(twinOf(d).key, s.id, s.id);
    assert.ok(s.side, `${s.id}: pictured from the side`);
    assert.deepEqual(designOf(JSON.parse(JSON.stringify(d)), SIX).dials, designOf(JSON.parse(JSON.stringify(d)), SIX).dials);
    assert.ok(studioShape(d).side, `${s.id}: its side view kept`);
  }
  assert.equal(studioShape(applyStart(fresh(), startById('ngc4013')!)).side!.warp, 4);
  // (Another start after one seen from the side: its side dials back to as before.)
  const back = applyStart(applyStart(fresh(), startById('ngc4013')!), startById('m51')!);
  assert.equal(studioShape(back).side, undefined);
  assert.equal(SOMBRERO_START.sideLat, 6);
});

test('Apply counts the star systems the bent edges move (D919)', () => {
  const d0 = fresh(), d = designSet(d0, 'warp', 6), g0 = of(d0), g1 = of(d);
  const far = rideCatalogue(studioShape(d0), d0).stars.filter((s) => Math.hypot(s.x, s.y) > 0.8 * studioShape(d0).radiusLy).slice(0, 5).map((s) => ({ id: s.id, realm: 'A' }));
  const m = heldMoves(g0, g1, far);
  assert.ok(m.moved.some((x) => x > 100), `the edges lift them: ${m.moved.map((x) => Math.round(x)).join(', ')}`);
});
