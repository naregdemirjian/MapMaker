// Stars as things the project owns and edits: adding, renaming, ranking, hiding, moving and
// deleting them, groups of stars, the star generator, and bringing files from before format 4
// (whose star maps only pointed at the bundled catalogue) up to date.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync, readdirSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { starMapSettings, laneKey, planeToLonLat, DEFAULT_STAR_MAP } from '../src/world-model/star-map.ts';
import { starScene, seedsFromCatalogue, type StarFile } from '../src/world-model/stars.ts';
import { generateStarField, inventName, DEFAULT_STAR_FIELD } from '../src/world-model/star-generator.ts';
import { upgradeStarMapsTo4, upgradeSnapshotTo4, upgradeSnapshotTo6, upgradedStarId } from '../src/world-model/star-upgrade.ts';
import { routeScene, routeLinks } from '../src/world-model/routes.ts';
import { showsDepth } from '../src/render-engine/stars.ts';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import { invertDiffs, SCHEMA_VERSION, type MapSpaceRow } from '../src/world-model/schema.ts';
import { ProjectRegistry } from '../src/server/projects.ts';
import { ProjectDb, readSnapshot, diffSnapshots } from '../src/server/db.ts';
import { projectResources } from '../src/server/resources.ts';
import * as cmd from '../src/domain/commands.ts';

/** The pairs of stars a map's routes join, each pair in order, sorted. */
const linksOf = (world: World, spaceId: string) => routeLinks(routeScene(world, spaceId).routes).map(([a, b]) => laneKey(a, b)).sort();
import { gregorian, NEG_INF } from '../src/core-time/index.ts';
import { lonLatToVec } from '../src/geo-kernel/vec.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = JSON.parse(readFileSync(join(root, 'data', 'stars', 'hyg-50ly.json'), 'utf8')) as StarFile;
const realSeeds = seedsFromCatalogue(file);
const hyg = (name: string) => { const s = file.stars.find((x) => x[1] === name); assert.ok(s, name); return s[0]; };
const Y = (y: number) => gregorian.fromCivil({ year: y });
const tables = (w: World) => JSON.stringify([w.all('star'), w.all('star_group'), w.all('star_group_member'), w.all('map_space'), w.all('star_route')].map((rows) => [...rows].sort((a, b) => (a.id < b.id ? -1 : 1))));

function setup(real = false) {
  const world = new World();
  const earth = cmd.seedProject(world, 'Stars').result.spaceId;
  const spaceId = cmd.createStarMap(world, 'Local space', real ? { stars: realSeeds } : {}).result;
  const scene = () => starScene(world, spaceId);
  const star = (name: string) => { const s = scene().stars.find((x) => x.name === name); assert.ok(s, `${name} is on the map`); return s; };
  const cfg = () => starMapSettings(world.get('map_space', spaceId))!;
  return { world, earth, spaceId, scene, star, cfg };
}

test('stars are made by hand: added with sensible defaults, kept inside the map, and undone', () => {
  const s = setup();
  const before = tables(s.world);
  const add = cmd.addStars(s.world, s.spaceId, [{ x: 4, y: -3, z: 2.5, name: '  Haven ', cls: 'K' }]);
  assert.equal(add.label, 'Add the star "Haven"');
  const haven = s.star('Haven');
  assert.deepEqual([add.result, haven.x, haven.y, haven.height, haven.cls, haven.absMag, haven.rank, haven.visibility, haven.locked, haven.source, haven.original, haven.numbered],
    [[haven.id], 4, -3, 2.5, 'K', 6.5, 0, 0, false, 'own', '', false]);
  assert.ok(Math.abs(haven.distance - Math.hypot(4, 3, 2.5)) < 1e-12);
  assert.deepEqual([haven.lon, haven.lat], planeToLonLat(4, -3));
  // Stars without a name get one that is not taken; an unknown kind of star is simply "not known".
  const two = cmd.addStars(s.world, s.spaceId, [{ x: 1, y: 1 }, { x: 2, y: 2, cls: 'nonsense', name: 'New star 1' }, { x: 3, y: 3 }]);
  assert.equal(two.label, 'Add 3 stars');
  assert.deepEqual(two.result.map((id) => s.scene().byId.get(id)!.name), ['New star 1', 'New star 1', 'New star 2'], 'a name the user typed is taken as typed, even if another star has it');
  assert.equal(s.scene().byId.get(two.result[1])!.cls, '?');
  assert.throws(() => cmd.addStars(s.world, s.spaceId, [{ x: 50.5, y: 0 }]), /outside the map/);
  assert.throws(() => cmd.addStars(s.world, s.spaceId, [{ x: Number.NaN, y: 0 }]), /needs a position/);
  assert.throws(() => cmd.addStars(s.world, s.spaceId, []), /no stars to add/);
  assert.throws(() => cmd.addStars(s.world, s.earth, [{ x: 0, y: 0 }]), /no longer exists/);
  assert.equal(s.scene().stars.length, 4, 'a refused addition leaves nothing behind');
  s.world.applyDiffs(invertDiffs(two.diffs));
  s.world.applyDiffs(invertDiffs(add.diffs));
  assert.equal(tables(s.world), before);
});

test('one star or many are renamed, ranked, dimmed, hidden, retyped and annotated, each as one step with a plain label', () => {
  const s = setup(true);
  const vega = s.star('Vega').id, sirius = s.star('Sirius').id, altair = s.star('Altair').id;
  const numbered = s.scene().stars.find((x) => x.numbered)!;
  const before = tables(s.world);
  const steps = [
    cmd.updateStars(s.world, [vega], { name: ' Throne ' }),
    cmd.updateStars(s.world, [vega, sirius, altair], { rank: 2 }),
    cmd.updateStars(s.world, [sirius], { rank: 1 }),
    cmd.updateStars(s.world, [sirius, altair], { visibility: 1 }),
    cmd.updateStars(s.world, [altair], { visibility: 2 }),
    cmd.updateStars(s.world, [vega], { notes: 'Seat of the League.', cls: 'B', abs_mag: -1, spectrum: ' B9 ', designation: ' Alp Lyr ' }),
    cmd.updateStars(s.world, [numbered.id], { name: 'Outpost' }),
  ];
  assert.deepEqual(steps.map((r) => r.label), [
    'Rename "Vega" to "Throne"', 'Make 3 stars capitals', 'Make "Sirius" major', 'Dim 2 stars', 'Hide "Altair"', 'Change "Throne"', `Rename "${numbered.name}" to "Outpost"`,
  ]);
  const t = s.scene().byId.get(vega)!;
  assert.deepEqual([t.name, t.original, t.rank, t.notes, t.cls, t.absMag, t.spectrum, t.designation], ['Throne', 'Vega', 2, 'Seat of the League.', 'B', -1, 'B9', 'Alp Lyr']);
  assert.deepEqual([s.scene().byId.get(sirius)!.rank, s.scene().byId.get(sirius)!.visibility, s.scene().byId.get(altair)!.visibility], [1, 1, 2]);
  assert.equal(s.scene().byId.get(numbered.id)!.numbered, false, 'a star given a real name is no longer written as a catalogue number');
  // The name a star came with is kept, and can be given back.
  const back = cmd.restoreStarName(s.world, vega);
  assert.equal(back.label, 'Give "Throne" back its name "Vega"');
  assert.equal(s.scene().byId.get(vega)!.name, 'Vega');
  assert.throws(() => cmd.restoreStarName(s.world, vega), /already has the name/);
  cmd.restoreStarName(s.world, numbered.id);
  assert.equal(s.scene().byId.get(numbered.id)!.numbered, true);
  assert.throws(() => cmd.updateStars(s.world, [vega], { name: '   ' }), /Give the star a name/);
  assert.throws(() => cmd.updateStars(s.world, [vega, sirius], { name: 'Twins' }), /one at a time/);
  assert.throws(() => cmd.updateStars(s.world, [vega, 'star_gone'], { rank: 1 }), /no longer exists/);
  assert.throws(() => cmd.updateStars(s.world, [vega], { cls: 'Q' }), /not a kind of star/);
  assert.throws(() => cmd.updateStars(s.world, [vega], { abs_mag: Number.NaN }), /not a number/);
  // Everything undoes, newest first, back to exactly where it started.
  cmd.updateStars(s.world, [vega], { name: 'Throne' });
  const fresh = setup(true);
  const id = (name: string) => fresh.star(name).id;
  const start = tables(fresh.world);
  const done = [cmd.updateStars(fresh.world, [id('Vega')], { name: 'Throne' }), cmd.updateStars(fresh.world, [id('Sirius'), id('Altair')], { rank: 2, visibility: 1, notes: 'x' }), cmd.updateStars(fresh.world, [id('Sirius')], { visibility: 2 })];
  assert.notEqual(tables(fresh.world), start);
  for (const r of done.reverse()) fresh.world.applyDiffs(invertDiffs(r.diffs));
  assert.equal(tables(fresh.world), start);
  assert.notEqual(tables(s.world), before);
});

test('stars move on the map and in height; the real stars stay put until they are unlocked', () => {
  const s = setup(true);
  const vega = s.star('Vega');
  assert.throws(() => cmd.moveStars(s.world, [{ id: vega.id, x: 1, y: 1 }]), /"Vega" is locked in place/);
  assert.throws(() => cmd.updateStars(s.world, [vega.id], { x: 1 }), /locked in place/);
  assert.throws(() => cmd.moveStars(s.world, [{ id: vega.id, x: 1, y: 1 }, { id: s.star('Sirius').id, x: 2, y: 2 }]), /2 of these stars are locked/);
  const [a, b] = cmd.addStars(s.world, s.spaceId, [{ x: 1, y: 1, name: 'Alpha' }, { x: 2, y: 2, z: -4, name: 'Beta' }]).result;
  const mv = cmd.moveStars(s.world, [{ id: a, x: 10, y: -10 }, { id: b, x: 11, y: -9 }]);
  assert.equal(mv.label, 'Move 2 stars');
  assert.deepEqual([s.star('Alpha').x, s.star('Alpha').y, s.star('Beta').x, s.star('Beta').y, s.star('Beta').height], [10, -10, 11, -9, -4]);
  assert.deepEqual([s.star('Alpha').lon, s.star('Alpha').lat], planeToLonLat(10, -10), 'the place the map draws the star follows');
  assert.equal(cmd.updateStars(s.world, [b], { z: 6.5 }).label, 'Move "Beta"');
  assert.equal(s.star('Beta').height, 6.5);
  assert.throws(() => cmd.moveStars(s.world, [{ id: a, x: 60, y: 0 }]), /outside the map/);
  assert.throws(() => cmd.moveStars(s.world, [{ id: a, x: Number.NaN, y: 0 }]), /not a place/);
  assert.throws(() => cmd.moveStars(s.world, []), /nothing to move/);
  s.world.applyDiffs(invertDiffs(mv.diffs));
  assert.deepEqual([s.star('Alpha').x, s.star('Beta').y], [1, 2]);
  // Unlocking is a decision the user takes, in so many words; then even a real star moves.
  assert.equal(cmd.updateStars(s.world, [vega.id], { locked: false }).label, 'Unlock "Vega"');
  cmd.moveStars(s.world, [{ id: vega.id, x: 0.5, y: 0.5 }]);
  assert.deepEqual([s.star('Vega').x, s.star('Vega').y, s.star('Vega').height], [0.5, 0.5, vega.height]);
});

test('groups gather stars under a name and a colour; deleting a star or a group tidies up after itself', () => {
  const s = setup(true);
  const vega = s.star('Vega').id, sirius = s.star('Sirius').id, altair = s.star('Altair').id, sun = s.star('Sun').id;
  const before = tables(s.world);
  const made = cmd.createStarGroup(s.world, s.spaceId, ' Core worlds ', { starIds: [vega, sirius] });
  assert.equal(made.label, 'Group 2 stars as "Core worlds"');
  const core = made.result;
  const g = () => s.scene().groupById.get(core)!;
  assert.deepEqual([g().name, [...g().members].sort(), g().visible, g().style], ['Core worlds', [vega, sirius].sort(), true, { ring: true, named: false, sector: false }]);
  assert.match(g().color, /^#[0-9a-f]{6}$/i);
  assert.deepEqual(s.scene().groupsOf.get(vega)!.map((x) => x.id), [core]);
  assert.throws(() => cmd.createStarGroup(s.world, s.spaceId, 'core WORLDS'), /already a group called/);
  assert.throws(() => cmd.createStarGroup(s.world, s.spaceId, '  '), /Give the group a name/);
  assert.throws(() => cmd.createStarGroup(s.world, s.earth, 'On a planet'), /no longer exists/);
  const rim = cmd.createStarGroup(s.world, s.spaceId, 'Rim', { color: '#123456', named: true, ring: false }).result;
  assert.equal(cmd.createStarGroup(s.world, s.spaceId, 'Empty').label, 'Create the group "Empty"');
  assert.deepEqual(s.scene().groups.map((x) => x.name), ['Core worlds', 'Rim', 'Empty'], 'groups keep the order they were made in');
  // Membership: adding twice changes nothing; a star can be in several groups.
  assert.equal(cmd.setStarGroupMembers(s.world, core, [altair, vega], true).label, 'Add 2 stars to "Core worlds"');
  assert.equal(g().members.size, 3);
  cmd.setStarGroupMembers(s.world, rim, [vega], true);
  assert.deepEqual(s.scene().groupsOf.get(vega)!.map((x) => x.name), ['Core worlds', 'Rim']);
  assert.equal(cmd.setStarGroupMembers(s.world, core, [sirius], false).label, 'Take "Sirius" out of "Core worlds"');
  assert.deepEqual([...g().members].sort(), [vega, altair].sort());
  assert.throws(() => cmd.setStarGroupMembers(s.world, core, ['star_gone'], true), /no longer exists/);
  // A group's name, colour and marks.
  assert.equal(cmd.updateStarGroup(s.world, core, { name: 'Heartland' }).label, 'Rename the group "Core worlds" to "Heartland"');
  cmd.updateStarGroup(s.world, core, { color: '#abcdef', named: true });
  assert.equal(cmd.updateStarGroup(s.world, core, { visible: false }).label, 'Hide the marks of "Heartland"');
  assert.deepEqual([g().name, g().color, g().style, g().visible], ['Heartland', '#abcdef', { ring: true, named: true, sector: false }, false]);
  assert.throws(() => cmd.updateStarGroup(s.world, core, { name: 'rim' }), /already a group called/);
  // Heights and stalks can be limited to one group.
  cmd.setStarMapOptions(s.world, s.spaceId, { stalks: true, depthFor: core });
  const star = (id: string) => s.scene().byId.get(id)!;
  assert.ok(showsDepth(s.cfg(), s.scene(), star(vega)) && !showsDepth(s.cfg(), s.scene(), star(sirius)));
  assert.ok(showsDepth({ depthFor: 'all' }, s.scene(), star(sirius)));
  assert.ok(showsDepth({ depthFor: 'sgrp_gone' }, s.scene(), star(sirius)), 'a limit to a group that is gone limits nothing');
  // ...or to major stars and capitals, capitals alone, or stars with a name of their own.
  const some = { id: 'x', rank: 0, numbered: true }, major = { id: 'y', rank: 1, numbered: false }, capital = { id: 'z', rank: 2, numbered: false };
  assert.deepEqual([some, major, capital].map((x) => showsDepth({ depthFor: 'ranked' }, s.scene(), x)), [false, true, true]);
  assert.deepEqual([some, major, capital].map((x) => showsDepth({ depthFor: 'capitals' }, s.scene(), x)), [false, false, true]);
  assert.deepEqual([some, major, capital].map((x) => showsDepth({ depthFor: 'named' }, s.scene(), x)), [false, true, true]);
  for (const who of ['ranked', 'capitals', 'named']) { cmd.setStarMapOptions(s.world, s.spaceId, { depthFor: who }); assert.equal(s.cfg().depthFor, who); }
  cmd.setStarMapOptions(s.world, s.spaceId, { depthFor: core });
  assert.throws(() => cmd.setStarMapOptions(s.world, s.spaceId, { depthFor: 'sgrp_gone' }), /group no longer exists/);
  // Deleting stars takes their lanes and their places in groups with them, and undo brings all of it back.
  cmd.toggleStarLane(s.world, s.spaceId, vega, sun);
  cmd.toggleStarLane(s.world, s.spaceId, sirius, sun);
  const mid = tables(s.world);
  const del = cmd.deleteStars(s.world, [vega, altair]);
  assert.equal(del.label, 'Delete 2 stars');
  assert.deepEqual([s.scene().stars.length, g().members.size, s.scene().groupById.get(rim)!.members.size, linksOf(s.world, s.spaceId)], [976, 0, 0, [laneKey(sirius, sun)]]);
  assert.equal(s.world.all('star_group_member').length, 0);
  s.world.applyDiffs(invertDiffs(del.diffs));
  assert.equal(tables(s.world), mid);
  assert.throws(() => cmd.deleteStars(s.world, ['star_gone']), /no longer exists/);
  // Deleting a group leaves its stars alone and lifts a depth limit that pointed at it.
  const delGroup = cmd.deleteStarGroup(s.world, core);
  assert.equal(delGroup.label, 'Delete the group "Heartland"');
  assert.deepEqual([s.scene().groups.map((x) => x.name), s.cfg().depthFor, s.scene().stars.length, s.scene().groupsOf.get(vega)!.map((x) => x.name)], [['Rim', 'Empty'], 'all', 978, ['Rim']]);
  s.world.applyDiffs(invertDiffs(delGroup.diffs));
  assert.equal(tables(s.world), mid);
  assert.ok(before !== mid);
});

test('the star generator: the same choices and seed always give the same field, inside the map, with names that never repeat', () => {
  const a = generateStarField({ count: 300, seed: 7 });
  const b = generateStarField({ count: 300, seed: 7 });
  assert.deepEqual(a, b, 'a preview is exactly what gets made');
  assert.notDeepEqual(generateStarField({ count: 300, seed: 8 }).map((s) => [s.x, s.y]), a.map((s) => [s.x, s.y]));
  for (const opts of [{}, { count: 2, centreStar: false }, { count: 1 }, { count: 2000, radiusLy: 200, clustering: 1 }, { count: 500, radiusLy: 5, thickness: 1 }, { count: 400, mix: 'dim' as const, naming: 'catalogue' as const }, { count: 400, mix: 'bright' as const, naming: 'invented' as const, thickness: 0 }]) {
    const o = { ...DEFAULT_STAR_FIELD, ...opts };
    const field = generateStarField(opts);
    assert.equal(field.length, o.count, `${o.count} stars asked for`);
    const names = new Set(field.map((s) => s.name!.toLowerCase()));
    assert.equal(names.size, field.length, 'no name is used twice');
    for (const s of field) {
      assert.ok(Math.hypot(s.x, s.y) <= o.radiusLy, `inside the map (${Math.hypot(s.x, s.y)} of ${o.radiusLy})`);
      assert.ok(Math.abs(s.z!) <= o.radiusLy && Number.isFinite(s.abs_mag!) && s.name!.length >= 3 && s.source === 'gen');
      if (o.thickness === 0 && !s.system) assert.equal(s.z, 0, 'a flat field stays on the plane');
    }
    if (o.centreStar) assert.deepEqual([field[0].x, field[0].y, field[0].z, field[0].rank], [0, 0, 0, 1], 'the home star sits at the centre');
    else assert.ok(field.every((s) => s.rank === undefined));
    // The whole field can be put on a map of that size in one step.
    const world = new World();
    cmd.seedProject(world, 'Gen');
    const id = cmd.createStarMap(world, 'Generated', { radiusLy: o.radiusLy, stars: field }).result;
    assert.equal(starScene(world, id).stars.length, o.count);
    assert.equal(starMapSettings(world.get('map_space', id))!.radiusLy, Math.max(5, o.radiusLy));
  }
  // The mix of star types follows the choice made.
  const share = (mix: 'realistic' | 'bright' | 'dim', cls: string) => generateStarField({ count: 1500, mix, seed: 3 }).filter((s) => s.cls === cls && !s.system).length / 1500;
  assert.ok(share('realistic', 'M') > 0.55 && share('bright', 'M') < 0.4 && share('dim', 'M') > 0.65);
  assert.ok(share('bright', 'A') > share('realistic', 'A') * 3);
  // Naming: all invented, all catalogue-style numbers, or names for the brighter stars only.
  assert.ok(generateStarField({ count: 200, naming: 'invented' }).every((s) => !s.numbered));
  assert.ok(generateStarField({ count: 200, naming: 'catalogue' }).slice(1).every((s) => s.numbered && /^[A-Z]{2} \d+( B)?$/.test(s.name!)));
  const mixed = generateStarField({ count: 600, naming: 'mixed' });
  assert.ok(mixed.some((s) => s.numbered) && mixed.some((s) => !s.numbered) && mixed.filter((s) => (s.abs_mag ?? 9) < 7 && !/ B$/.test(s.name!)).every((s) => !s.numbered));
  // Clustering gathers the stars: their nearest neighbours are closer than in an even field.
  const meanNearest = (clustering: number) => {
    const f = generateStarField({ count: 400, clustering, seed: 11, centreStar: false }).filter((s) => !s.system);
    return f.reduce((sum, s) => sum + Math.min(...f.filter((o) => o !== s).map((o) => Math.hypot(o.x - s.x, o.y - s.y))), 0) / f.length;
  };
  assert.ok(meanNearest(1) < meanNearest(0) * 0.85, `clustered ${meanNearest(1)} against even ${meanNearest(0)}`);
  // Thickness spreads the stars above and below the plane.
  const meanHeight = (thickness: number) => generateStarField({ count: 400, thickness, seed: 5 }).reduce((sum, s) => sum + Math.abs(s.z!), 0) / 400;
  assert.ok(meanHeight(1) > meanHeight(0.25) * 2.5 && meanHeight(0) < 0.01);
  // Companions sit close to their primary and are named after it.
  const pairs = a.filter((s) => s.system);
  assert.ok(pairs.length >= 4 && pairs.length % 2 === 0);
  for (let i = 0; i < pairs.length; i += 2) {
    assert.equal(pairs[i + 1].name, `${pairs[i].name} B`);
    assert.equal(pairs[i].system, pairs[i + 1].system);
    assert.ok(Math.hypot(pairs[i].x - pairs[i + 1].x, pairs[i].y - pairs[i + 1].y) < 0.2);
  }
  // Names already on the map are never given again, so a second batch can be added to the same map.
  const world = new World();
  cmd.seedProject(world, 'Gen');
  const id = cmd.createStarMap(world, 'Twice', { stars: a }).result;
  const more = generateStarField({ count: 300, seed: 7 }, starScene(world, id).stars.map((s) => s.name));
  const taken = new Set(a.map((s) => s.name!.toLowerCase()));
  assert.ok(more.every((s) => !taken.has(s.name!.toLowerCase())));
  cmd.addStars(world, id, more);
  assert.equal(starScene(world, id).stars.length, 600);
  // Invented names are pronounceable words of a sensible length.
  let seed = 1;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 2000; i++) assert.match(inventName(rand), /^[A-Z][a-z]{2,9}$/);
  assert.throws(() => cmd.createStarMap(world, 'Too many', { stars: Array.from({ length: cmd.MAX_STARS + 1 }, (_, i) => ({ x: i % 40, y: 0 })) }), /at most 20,000 stars/);
});

/** The map_space rows of a file from before format 4: one planet, one star map of the real stars, one invented star map. */
function oldSpaces(): MapSpaceRow[] {
  const vega = hyg('Vega'), sirius = hyg('Sirius'), altair = hyg('Altair');
  const base = { body_id: null, radius_m: null, unit: 'ly', parent_space_id: null, kind: 'plane' as const };
  return [
    { id: 'space_earth', name: 'Earth', kind: 'sphere', body_id: null, radius_m: 6371008.8, unit: 'km', parent_space_id: null, root_face: 1, sort_order: 0, settings: JSON.stringify({ basemap: 'natural-earth' }) } as MapSpaceRow,
    { ...base, id: 'space_real1', name: 'Nearby stars', root_face: 2, sort_order: 1, settings: JSON.stringify({ projection: 'starPlane', basemap: 'none', custom: 'kept', stars: { catalogue: 'hyg', names: false, heights: true, faintest: 9, lanes: [[0, vega], [vega, sirius], [sirius, vega], [5, 99999999], [altair, altair]], featured: [vega, altair, vega, 99999999], laneArcs: false, laneDistances: true, stalks: true, depthFor: 'featured' } }) } as MapSpaceRow,
    { ...base, id: 'space_empty1', name: 'Invented', root_face: 3, sort_order: 2, settings: JSON.stringify({ projection: 'starPlane', basemap: 'none', stars: { catalogue: 'none', lanes: [[0, vega]], featured: [vega] } }) } as MapSpaceRow,
  ];
}

test('upgrading star maps from before format 4: the same map, now made of the project\'s own rows', () => {
  const vega = hyg('Vega'), sirius = hyg('Sirius'), altair = hyg('Altair');
  let reads = 0;
  const up = upgradeStarMapsTo4(oldSpaces(), () => { reads++; return file; });
  assert.deepEqual(up.spaces.map((c) => c.after.id), ['space_real1', 'space_empty1'], 'planets are left alone');
  assert.equal(up.stars.length, 978, 'only the map that showed the real stars gets them');
  assert.ok(up.stars.every((r) => r.space_id === 'space_real1' && r.locked === 1 && r.name === r.original_name));
  const v = up.stars.find((r) => r.id === upgradedStarId('space_real1', vega))!;
  const want = realSeeds.find((x) => x.source === `hyg:${vega}`)!;
  assert.deepEqual([v.name, v.x, v.y, v.z, v.cls, v.source, v.rank], ['Vega', want.x, want.y, want.z, 'A', `hyg:${vega}`, 0]);
  assert.equal(upgradedStarId('space_real1', 0), 'star_h0_real1');
  const real = starMapSettings(up.spaces[0].after)!;
  const sid = (n: number) => upgradedStarId('space_real1', n);
  assert.deepEqual(real, { ...DEFAULT_STAR_MAP, names: false, heights: true, faintest: 9, stalks: true, depthFor: 'sgrp_feat_real1' });
  // Lanes stay in the settings as format 4 kept them; format 6 then makes them routes.
  const raw = JSON.parse(up.spaces[0].after.settings).stars;
  assert.deepEqual([raw.lanes, raw.laneArcs], [[laneKey(sid(0), sid(vega)), laneKey(sid(vega), sid(sirius))], false]);
  assert.equal(JSON.parse(up.spaces[0].after.settings).custom, 'kept', 'settings the upgrade does not know are kept');
  assert.deepEqual(up.groups.map((g) => [g.id, g.space_id, g.name, JSON.parse(g.style)]), [['sgrp_feat_real1', 'space_real1', 'Featured', { ring: true, named: true }]]);
  assert.deepEqual(up.members.map((m) => m.star_id).sort(), [sid(vega), sid(altair)].sort());
  // An invented map had no stars of its own to keep; lanes and featured stars that pointed at the catalogue go.
  assert.deepEqual(starMapSettings(up.spaces[1].after), { ...DEFAULT_STAR_MAP });
  // Doing it again gives exactly the same rows, so an older backup compares cleanly with an upgraded project.
  assert.deepEqual(upgradeStarMapsTo4(oldSpaces(), () => file), up);
  assert.ok(reads >= 1);
  // With no star map at all the catalogue is never even looked for.
  const none = upgradeStarMapsTo4(oldSpaces().slice(0, 1), () => { throw new Error('not needed'); });
  assert.deepEqual([none.spaces.length, none.stars.length], [0, 0]);
  const invented = upgradeStarMapsTo4(oldSpaces().slice(2), () => { throw new Error('not needed'); });
  assert.equal(invented.spaces.length, 1);
  // The same through a whole snapshot.
  const snap = upgradeSnapshotTo4({ map_space: oldSpaces() }, () => file);
  assert.deepEqual([snap.map_space!.length, snap.star!.length, snap.star_group!.length, snap.star_group_member!.length], [3, 978, 1, 2]);
  const world = World.fromSnapshot({ ...snap, face: [{ id: 1, space_id: 'space_earth', parent_id: null, is_leaf: 1 }, { id: 2, space_id: 'space_real1', parent_id: null, is_leaf: 1 }, { id: 3, space_id: 'space_empty1', parent_id: null, is_leaf: 1 }] });
  const scene = starScene(world, 'space_real1');
  assert.deepEqual([scene.stars.length, scene.centre?.name, scene.groups[0].members.size, starScene(world, 'space_empty1').stars.length], [978, 'Sun', 2, 0]);
});

test("the data service finds Map Maker's own star catalogue, and reads it once", () => {
  const res = projectResources(join(root, 'data'));
  const first = res.starCatalogue();
  assert.equal(first.stars.length, 978);
  assert.equal(res.starCatalogue(), first);
  // Given no folder (or a wrong one) it still finds the copy that ships beside the program.
  assert.equal(projectResources(join(root, 'no-such-folder')).starCatalogue().stars.length, 978);
});

/** Turn a freshly made project file back into what format 3 wrote: no star tables, star maps pointing at the catalogue. */
function downgradeToFormat3(dbFile: string, starSettings: Record<string, unknown>): void {
  const db = new DatabaseSync(dbFile);
  try {
    db.exec('DROP TABLE star_group_member; DROP TABLE star_group; DROP TABLE star;');
    const spaces = db.prepare("SELECT id, settings FROM map_space WHERE kind = 'plane'").all() as Array<{ id: string; settings: string }>;
    for (const sp of spaces) db.prepare('UPDATE map_space SET settings = ? WHERE id = ?').run(JSON.stringify({ ...JSON.parse(sp.settings), stars: starSettings }), sp.id);
    db.prepare("UPDATE meta SET value = '3' WHERE key = 'schema_version'").run();
    // Journal entries written by this version mention tables format 3 never had; an old file's journal has none.
    db.exec('DELETE FROM journal');
    db.prepare("INSERT INTO journal (label, created_at, diffs, state) VALUES ('An old step', '2026-01-01T00:00:00.000Z', '[]', 'done')").run();
    db.prepare("INSERT INTO journal (label, created_at, diffs, state) VALUES ('An undone step', '2026-01-01T00:00:01.000Z', '[]', 'undone')").run();
  } finally { db.close(); }
}

test('opening a format 3 project upgrades it once, after a backup, and older backups and versions still restore', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mapmaker-upgrade-'));
  // Every registry is closed before the folder is removed: Windows will not delete a file that is still open.
  const regs: ProjectRegistry[] = [];
  const registry = (dataDir?: string) => { const r = new ProjectRegistry(dir, dataDir); regs.push(r); return r; };
  try {
    const vega = hyg('Vega'), sirius = hyg('Sirius');
    const reg = registry();
    const info = reg.create('Old film');
    const db = reg.get(info.id);
    const world = World.fromSnapshot(db.snapshot());
    const engine = new Engine(world);
    const save = <T,>(r: cmd.CommandResult<T>) => { db.commit(r.label, r.diffs, db.journalState().head); return r.result; };
    const spaceId = save(cmd.createStarMap(world, 'Nearby stars'));
    const layerId = world.all('layer').find((l) => l.space_id === spaceId)!.id;
    const A = save(cmd.createEntity(world, { type_id: 'polity', name: 'Sol Union' }));
    const ring = [[-8, -8], [8, -8], [8, 8], [-8, 8]].map(([x, y]) => lonLatToVec(...planeToLonLat(x, y)));
    save(cmd.paintTerritory(world, engine, { spaceId, layerId, ring, value: A, snap: 1e-9, mode: { kind: 'correct', t: NEG_INF } }));
    const projectDir = db.dir;
    reg.closeAll();
    const dbFile = ProjectDb.databasePath(projectDir);
    downgradeToFormat3(dbFile, { catalogue: 'hyg', names: true, heights: false, faintest: null, lanes: [[0, vega]], featured: [sirius], laneArcs: true, laneDistances: true, stalks: true, depthFor: 'featured' });
    for (const f of readdirSync(join(projectDir, 'backups'))) rmSync(join(projectDir, 'backups', f));
    // A version saved by the old program, kept beside the project.
    const oldCopy = join(dir, 'old-format-3.db');
    copyFileSync(dbFile, oldCopy);
    assert.equal(readSnapshot(oldCopy).star!.length, 0);

    // Without Map Maker's own catalogue file the upgrade cannot be done: the project is left exactly as it was.
    assert.throws(() => ProjectDb.open(projectDir, { starCatalogue: () => { throw Object.assign(new Error('The star catalogue file is missing.'), { code: 'missing-data' }); } }), /catalogue file is missing/);
    assert.equal(readSnapshot(dbFile).meta!.find((m) => m.key === 'schema_version')!.value, '3', 'a failed upgrade changes nothing');
    assert.equal(readSnapshot(dbFile).star!.length, 0);
    for (const f of readdirSync(join(projectDir, 'backups'))) rmSync(join(projectDir, 'backups', f));

    const reg2 = registry(join(root, 'data'));
    const db2 = reg2.get(info.id);
    const backups = db2.backups();
    assert.equal(backups.length, 1, 'the file as it was is backed up before it is changed');
    const backupFile = backups[0].file;
    assert.equal(readSnapshot(backupFile).meta!.find((m) => m.key === 'schema_version')!.value, '3');
    const snap = db2.snapshot();
    assert.equal(snap.meta!.find((m) => m.key === 'schema_version')!.value, String(SCHEMA_VERSION));
    const w2 = World.fromSnapshot(snap);
    const scene = starScene(w2, spaceId);
    const cfg = starMapSettings(w2.get('map_space', spaceId))!;
    const sid = (n: number) => upgradedStarId(spaceId, n);
    assert.equal(scene.stars.length, 978);
    assert.deepEqual([scene.centre?.name, scene.byId.get(sid(vega))?.name, scene.groups.map((g) => g.name), [...scene.groups[0].members]], ['Sun', 'Vega', ['Featured'], [sid(sirius)]]);
    assert.deepEqual([linksOf(w2, spaceId), cfg.depthFor, cfg.stalks], [[laneKey(sid(0), sid(vega))], scene.groups[0].id, true]);
    assert.equal(w2.all('star_route')[0].type, 'lane', 'a lane of the old file is now a route of the kind "Lane"');
    // The territory drawn before the upgrade is untouched.
    assert.equal(new Engine(w2).valueAtPoint(spaceId, layerId, lonLatToVec(...planeToLonLat(7.9, -7.9)), Y(2000)), A);
    assert.deepEqual(w2.arrangement(spaceId).validate(), []);
    // Steps from before the upgrade can no longer be undone or redone (they describe the old form of the file).
    assert.deepEqual([db2.journalState().canUndo, db2.journalState().canRedo], [false, false]);
    // Work goes on as usual, and its own steps undo.
    const save2 = <T,>(r: cmd.CommandResult<T>) => { db2.commit(r.label, r.diffs, db2.journalState().head); return r.result; };
    save2(cmd.updateStars(w2, [sid(vega)], { name: 'Throne', rank: 2 }));
    assert.equal(db2.journalState().canUndo, true);
    reg2.closeAll();

    // Opening again upgrades nothing and makes no second upgrade backup.
    const reg3 = registry(join(root, 'data'));
    const db3 = reg3.get(info.id);
    assert.equal(db3.backups().length, 1);
    assert.equal(db3.snapshot().star!.length, 978);
    // Restoring the backup from before the upgrade brings back the project as it was then, in today's form:
    // the only thing that differs is the one star renamed since.
    const restored = db3.restoreBackup(basename(backupFile));
    assert.deepEqual(restored.diffs.map((d) => [d.table, (d.after as { name?: string } | null)?.name]), [['star', 'Vega']]);
    assert.equal(db3.snapshot().star!.find((r) => r.id === sid(vega))!.rank, 0);
    // An older file compares cleanly with the upgraded project, star for star.
    const older = upgradeSnapshotTo6(upgradeSnapshotTo4(readSnapshot(oldCopy), () => file));
    assert.deepEqual(diffSnapshots(db3.snapshot(), older).filter((d) => ['star', 'star_group', 'star_group_member', 'map_space', 'star_route'].includes(d.table)), []);
    reg3.closeAll();
  } finally {
    for (const r of regs) r.closeAll();
    rmSync(dir, { recursive: true, force: true });
  }
});
