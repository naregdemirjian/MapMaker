// The Galaxy Studio's step 3b (D902; the plan D488, sections 4 and 5): a studio galaxy's own shape (arms from the bar's
// ends, reaching as far whatever their winding, every arm drawn, none at all drawn too), its star systems riding it
// (each from its own number; held realms kept whole; never cut off, never dropped below the count), their names by
// number, New random details for one part alone, the Map step's logic; and today's galaxies and step 3a's as they were.
// The fuller measures (neighbours over many galaxies, realms under every change, 500 random designs) are in
// docs/research/galaxy-studio/tools/ride-measure.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { galaxyModel, galaxyCatalogue, galaxyCached, galaxyDust, heldMoves, keepRealms, noiseSeedOf, SYSTEM_ID_BASE, type GalaxySettings, type StudioModel } from '../src/space/galaxy.ts';
import { newDesign, designSet, designOf, designProblems, newRandomDetails, otherNames, summaryOf, armsPart, armNames, galaxyKeys, type GalaxyDesign } from '../src/space/galaxy-design.ts';
import { rideSystems, otherSystems, homeAt, pushAt, systemName, type Placed } from '../src/space/galaxy-ride.ts';
import { armStarts } from '../src/space/galaxy-shape.ts';
import { armUniforms, cloudData, starData, volumeParams } from '../src/space/galaxy-content.ts';
import { galaxyPicture } from '../src/space/galaxy-picture.ts';
import { pictureSpec } from '../src/space/galaxy-pictures.ts';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { spaceSettingsOf } from '../src/world-model/world-settings.ts';
import { NEG_INF } from '../src/core-time/index.ts';

const SIX = { kind: 'invented' as const, seed: 4242, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };
const studio = (six: Partial<typeof SIX> = {}, names = 777): GalaxySettings => { const s = { ...SIX, ...six }; return { ...s, v: 2, design: newDesign(s, names) }; };
const asG = (d: GalaxyDesign): GalaxySettings => ({ kind: 'invented', ...summaryOf(d), v: 2, design: d });
const modelOf = (g: GalaxySettings) => galaxyModel(g) as StudioModel;
const placed = (g: GalaxySettings) => new Map(rideSystems(modelOf(g), g.design!).map((s) => [s.id, s]));
const RAD = Math.PI / 180;
const at = (a: { rRef: number; betaRef: number; pitch: number }, r: number) => Math.PI - (a.betaRef - Math.log(r / a.rRef) / Math.tan(a.pitch * RAD) / RAD) * RAD;
const turnGap = (x: number, y: number) => { let d = x - y; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); return Math.abs(d); };

test('the studio\'s shape: arms from the bar\'s ends, the rest between them at one radius, reaching as far whatever the winding (D902)', () => {
  assert.deepEqual(armStarts(4, true), [0, 180, 90, 270]);
  assert.deepEqual(armStarts(5, true), [0, 180, 60, 270, 120]);
  assert.deepEqual(armStarts(3, false), [0, 120, 240]);
  assert.deepEqual(armStarts(4, false), armStarts(4, true), 'an even count: the same arms with or without a bar');
  for (const n of [1, 2, 3, 4, 5, 8]) for (const pitch of [4, 14, 40]) {
    const m = modelOf(studio({ arms: n, pitch })), bar = m.bar!;
    assert.equal(m.arms.length, n);
    m.arms.forEach((a, k) => {
      const ride = m.ride.arms[k];
      assert.equal(ride.r0, bar.half, 'each starts at the bar\'s ends\' radius');
      // (The first two at the bar's ends.)
      if (k < 2) assert.ok(turnGap(at(a, bar.half), Math.PI - (bar.angle + 180 * k) * RAD) < 1e-9, `${n} arms at ${pitch}°: arm ${k} from the bar's end`);
      // (The rest start at the same radius, between them.)
      assert.ok(Math.abs(ride.r0 - bar.half) < 1e-9);
      assert.ok(a.from >= -4 * 360 + 25 && a.to <= 360 + 25 && a.from < a.to, 'within the 3D\'s six turns');
    });
    // (They reach the same radius however wound: today's reached 0.57 of the radius at 14°, past the galaxy at 30°.)
    if (pitch >= 6) assert.ok(m.ride.arms.every((r) => Math.abs(r.r1 - 1.1 * 50000) < 1), `${n} arms at ${pitch}°: all reach 1.1 of the size`);
  }
  // Where they start and how far they reach, without a bar.
  const d = designSet(designSet(designSet(studio().design!, 'bar', 0), 'start', 0.3), 'reach', 0.8), m = modelOf(asG(d));
  assert.equal(m.bar, null);
  assert.ok(m.ride.arms.every((r) => Math.abs(r.r0 - 15000) < 1e-6 && Math.abs(r.r1 - 40000) < 1e-6));
  // The arms' names as since step 3a (from the names seed and the arm pattern's number): nothing above renames one.
  assert.deepEqual(m.arms.map((a) => a.name), armNames(d, 4));
});

test('a galaxy without arms: drawn (its model, 3D numbers, stars, clouds, glow, flat picture, catalogue), no names of arms (D902)', () => {
  const d = studio().design!;
  d.parts = d.parts.filter((p) => p.type !== 'arms');
  const g = { ...asG(d), arms: 0 }, m = galaxyModel(g);
  assert.equal(m.arms.length, 0);
  assert.ok([...m.home].every(Number.isFinite));
  assert.ok(Object.values(volumeParams(m)).flat(2).every((x) => typeof x !== 'number' || Number.isFinite(x)));
  assert.equal(armUniforms(m).n, 0);
  assert.ok([...starData(m, noiseSeedOf(g), 3000)].every(Number.isFinite));
  assert.ok([...cloudData(m, noiseSeedOf(g))].every(Number.isFinite));
  assert.ok([...galaxyDust(m, 3000, 5).points].every(Number.isFinite));
  assert.ok(galaxyPicture(pictureSpec(g, 48)).length > 0);
  const cat = galaxyCatalogue(g);
  assert.equal(cat.stars.length, 601);
  assert.ok(cat.stars.every((s) => [s.x, s.y, s.z].every(Number.isFinite)));
  assert.deepEqual(galaxyCached(g).arms, []);
  assert.deepEqual(designProblems(d, { ...summaryOf(d), arms: 0 }), [], 'a design without arms is whole');
});

test('star systems ride the galaxy: each its own number (a new count moves none), named by number, drawn on the arms the 3D draws (D902)', () => {
  const g = studio(), P = placed(g), cat = galaxyCatalogue(g);
  assert.equal(cat.stars[0].id, 0);
  assert.equal(cat.stars.length, 601);
  assert.equal(new Set(cat.stars.map((s) => s.name)).size, 601, 'every name its own');
  // A new count: the others where they were, named as they were.
  const fewer = galaxyCatalogue({ ...g, systems: 300 }), more = galaxyCatalogue({ ...g, systems: 900 });
  for (const s of fewer.stars) assert.deepEqual(s, cat.byId.get(s.id));
  for (const s of cat.stars) assert.deepEqual({ ...s, dist: 0 }, { ...more.byId.get(s.id)!, dist: 0 });
  // Names by number alone: the same numbers' names for every shape and count; another names seed, other names.
  assert.equal(systemName(777, SYSTEM_ID_BASE + 7), cat.byId.get(SYSTEM_ID_BASE + 7)!.name);
  const other = galaxyCatalogue(asG(designSet(designSet(g.design!, 'winding', 30), 'arms', 7)));
  assert.deepEqual(other.stars.map((s) => s.name), cat.stars.map((s) => s.name));
  assert.notEqual(galaxyCatalogue(asG(otherNames(g.design!, 778))).byId.get(SYSTEM_ID_BASE)!.name, cat.byId.get(SYSTEM_ID_BASE)!.name);
  // Where they lie: about 60 % on the arms, the rest in the disc, none in the crowded middle.
  const onArms = [...P.values()].filter((s) => s.id && s.key[0] === 'a').length;
  assert.ok(onArms > 300 && onArms < 420, `${onArms} on the arms`);
  assert.ok([...P.values()].every((s) => s.id === 0 || Math.hypot(s.p[0], s.p[1]) > 0.09 * 50000));
  // Drawn where the 3D's push takes their place (within a light-year), so an arm's systems lie on the arm it draws.
  const m = modelOf(g);
  for (const s of [...P.values()].slice(0, 200)) { const [dx, dy] = pushAt(m, s.p[0], s.p[1]); assert.ok(Math.hypot(s.p[0] + dx - s.place[0], s.p[1] + dy - s.place[1]) < 1); }
  // Where they lie and how clear of the middle: on the arms alone; into the middle and the bar.
  const armsOnly = [...placed(asG(designSet(g.design!, 'lie', 0))).values()].filter((s) => s.id);
  assert.ok(armsOnly.every((s) => s.key[0] === 'a'));
  const into = [...placed(asG(designSet(g.design!, 'clear', 0))).values()].filter((s) => s.id && (s.key[0] === 'b' || s.key[0] === 'm'));
  assert.ok(into.length > 20, `${into.length} in the middle and the bar`);
  // One degree more winding: most of each system's five nearest stay among them (the plan's mark: 80 %).
  const Q = placed(asG(designSet(g.design!, 'winding', 15)));
  const list = [...P.values()].filter((s) => s.id), near = (M: Map<number, Placed>, id: number) => list.map((s) => [s.id, Math.hypot(M.get(s.id)!.p[0] - M.get(id)!.p[0], M.get(s.id)!.p[1] - M.get(id)!.p[1])] as const).filter(([j]) => j !== id).sort((a, b) => a[1] - b[1]).slice(0, 5).map(([j]) => j);
  let kept = 0;
  for (const s of list.slice(0, 100)) { const before = new Set(near(P, s.id)); kept += near(Q, s.id).filter((j) => before.has(j)).length; }
  assert.ok(kept / 500 >= 0.8, `${(kept / 5).toFixed(0)} % of neighbours kept`);
});

test('realms kept whole: held systems ride as one piece through every change, never switch to an added arm, stay past the count (D902)', () => {
  const world = new World();
  cmd.seedProject(world, 'Realms');
  const g = studio();
  const id = cmd.createSpaceMap(world, 'Ours', 'galaxy', undefined, g).result;
  const read = () => spaceSettingsOf(world.get('map_space', id))!.galaxy!;
  // Three realms of the 20 systems nearest an arm system far out, and one held on a lane alone.
  const P = placed(read()), list = [...P.values()].filter((s) => s.id), taken = new Set<number>(), realms: number[][] = [];
  for (const c of list.filter((s) => s.key[0] === 'a' && Math.hypot(s.p[0], s.p[1]) > 20000).slice(0, 40)) {
    if (realms.length === 3 || taken.has(c.id)) continue;
    const r = list.filter((s) => !taken.has(s.id)).sort((a, b) => Math.hypot(a.p[0] - c.p[0], a.p[1] - c.p[1]) - Math.hypot(b.p[0] - c.p[0], b.p[1] - c.p[1])).slice(0, 20).map((s) => s.id);
    r.forEach((x) => taken.add(x));
    realms.push(r);
  }
  realms.forEach((stars, k) => {
    const e = cmd.createEntity(world, { type_id: 'polity', name: `Realm ${k}` }).result;
    cmd.holdStars(world, { spaceId: id, stars, entity: e, mode: { kind: 'correct', t: NEG_INF } });
  });
  const held = cmd.heldStarsOf(world, id);
  assert.equal(held.length, 60);
  assert.equal(new Set(held.map((h) => h.realm)).size, 3);
  // Every change the studio makes, applied as Apply applies it: no realm comes apart, nothing held leaves the map.
  const changes: Array<[string, (d: GalaxyDesign) => GalaxyDesign]> = [
    ['winding 15°', (d) => designSet(d, 'winding', 15)], ['winding 30°', (d) => designSet(d, 'winding', 30)], ['winding 6°', (d) => designSet(d, 'winding', 6)],
    ['five arms', (d) => designSet(d, 'arms', 5)], ['two arms', (d) => designSet(d, 'arms', 2)], ['one arm', (d) => designSet(d, 'arms', 1)],
    ['no bar', (d) => designSet(d, 'bar', 0)], ['larger', (d) => designSet(d, 'size', 70000)], ['another pattern', (d) => designSet(d, 'seed', 99)],
    ['New random details of the arms', (d) => newRandomDetails(d, armsPart(d)!.id)], ['reach 0.7', (d) => designSet(d, 'reach', 0.7)], ['100 star systems', (d) => designSet(d, 'systems', 100)],
  ];
  for (const [name, change] of changes) {
    const before = read(), d = change(before.design!);
    const moves = heldMoves(before, keepRealms(before, asG(d), held), held);
    const r = cmd.setGalaxy(world, id, asG(d));
    const after = read(), cat = galaxyCatalogue(after);
    assert.ok(held.every((h) => cat.byId.has(h.id)), `${name}: every held system on the map`);
    const now = heldMoves(before, after, held);
    assert.equal(now.apart, 0, `${name}: no realm comes apart`);
    assert.deepEqual(now.moved, moves.moved, `${name}: Apply's line says what Apply does`);
    if (name === '100 star systems') assert.ok(now.beyond > 0 && cat.stars.length === 1 + 100 + now.beyond, 'the held ones past the count kept');
    void r;
  }
  // Held systems never switch to an added arm: from four arms to eight, each keeps its carrier or its realm's.
  const four = read(), eight = asG(designSet(four.design!, 'arms', 8));
  cmd.setGalaxy(world, id, eight);
  const keys = (x: GalaxySettings) => new Map(rideSystems(modelOf(x), x.design!).map((s) => [s.id, s.key]));
  const k4 = keys(four), k8 = keys(read());
  assert.ok(held.every((h) => k8.get(h.id) === k4.get(h.id) || !/\.[4-7]$/.test(k8.get(h.id)!)), 'none on an added arm');
  // The record holds the realms and their places, checked when read.
  assert.ok(read().design!.map.realms!.length >= 3);
  assert.deepEqual(designProblems(read().design, read()), []);
  // A realm's member left alone (its realm-mates let go) stays where it is.
  const alone = realms[0][0], was = galaxyCatalogue(read()).byId.get(alone)!;
  const solo = keepRealms(read(), read(), [{ id: alone, realm: 'x' }]), now = galaxyCatalogue(solo).byId.get(alone)!;
  assert.ok(Math.hypot(was.x - now.x, was.y - now.y, was.z - now.z) < 1, `alone, it stays (${Math.round(Math.hypot(was.x - now.x, was.y - now.y))} ly)`);
});

test('New random details changes its part alone; Other star systems keeps held ones and never reuses a number; home put anywhere (D902)', () => {
  const g = studio(), d = g.design!, m = modelOf(g);
  const arms = modelOf(asG(newRandomDetails(d, armsPart(d)!.id))), disc = modelOf(asG(newRandomDetails(d, 2)));
  assert.notDeepEqual(arms.arms.map((a) => a.betaRef), m.arms.map((a) => a.betaRef), 'the arms wander anew');
  assert.deepEqual(arms.arms.slice(0, 2), m.arms.slice(0, 2), '... but the two from the bar\'s ends');
  assert.deepEqual(arms.bar, m.bar, '... the bar stays');
  assert.equal(arms.ride.noise, m.ride.noise, '... and the disc\'s clouds and dust');
  assert.equal(newRandomDetails(d, 4), d, 'a bar has none of its own yet (it lies where its arms begin)');
  assert.deepEqual(disc.arms, m.arms, 'the disc anew: the arms stay');
  assert.notEqual(disc.ride.noise, m.ride.noise, '... its clouds, dust and stars anew');
  // Only shape 1's parts, and not the middle (it has no random details yet); each changes the shape's key alone.
  assert.equal(newRandomDetails(d, 1), d);
  const k = galaxyKeys(g), k2 = galaxyKeys(asG(newRandomDetails(d, 2)));
  assert.ok(k.shape !== k2.shape && k.names === k2.names);
  // Other star systems: the held ones (here 1000 and 1001, pinned as Apply would) stay where they are with their names.
  const held = [{ id: SYSTEM_ID_BASE, realm: 'a' }, { id: SYSTEM_ID_BASE + 1, realm: 'a' }];
  const kept = keepRealms(g, g, held), before = galaxyCatalogue(kept);
  const o = otherSystems(kept.design!, 5151), after = galaxyCatalogue(asG(o));
  for (const h of held) { const a = before.byId.get(h.id)!, b = after.byId.get(h.id)!; assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 1e-6 && a.name === b.name); }
  assert.ok(o.map.first! >= SYSTEM_ID_BASE + 600, 'new systems numbered past every number used');
  assert.equal(after.stars.length, 1 + 600 + 2);
  assert.ok(Math.hypot(after.byId.get(o.map.first!)!.x - before.byId.get(SYSTEM_ID_BASE + 5)!.x) > 0);
  // Home put at a place: it is there (riding the carrier it lies on).
  const h = homeAt(m, d, [21000, -8000, 0]), home = galaxyModel(asG(h)).home;
  assert.ok(Math.hypot(home[0] - 21000, home[1] + 8000) < 1, `home at ${home.map(Math.round)}`);
  assert.deepEqual(designOf(JSON.parse(JSON.stringify(h)), summaryOf(h)), h, 'kept as it is');
});

test('today\'s galaxies and step 3a\'s as they were; a legacy map never left with fewer star systems than its held ones (D902)', () => {
  // Step 3a's studio galaxies (version 1): today's shape and star systems.
  const g3a: GalaxySettings = { ...SIX, v: 2, design: newDesign(SIX, 777, 1) };
  assert.deepEqual(galaxyCatalogue(g3a), galaxyCatalogue(SIX));
  assert.deepEqual(galaxyModel(g3a).arms.map((a) => ({ ...a, name: '' })), galaxyModel(SIX).arms.map((a) => ({ ...a, name: '' })));
  // A legacy map: made again with fewer star systems than its highest held one keeps that one.
  const world = new World();
  cmd.seedProject(world, 'Old');
  const id = cmd.createSpaceMap(world, 'Old', 'galaxy', undefined, SIX).result;
  const e = cmd.createEntity(world, { type_id: 'polity', name: 'Old Realm' }).result;
  cmd.holdStars(world, { spaceId: id, stars: [SYSTEM_ID_BASE + 450], entity: e, mode: { kind: 'correct', t: NEG_INF } });
  cmd.setGalaxy(world, id, { ...SIX, systems: 100 });
  const kept = spaceSettingsOf(world.get('map_space', id))!.galaxy!;
  assert.equal(kept.systems, 451);
  assert.ok(galaxyCatalogue(kept).byId.has(SYSTEM_ID_BASE + 450));
});
