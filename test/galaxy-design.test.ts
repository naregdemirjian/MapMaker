// A studio galaxy's own record (D901; the Galaxy Studio's plan, D488, step 3a): its settings list, its design kept
// through every command that rewrites a galaxy (the plan's section 11: "saving a galaxy's settings forgets anything
// new"), checked and filled when read, its keys by tier, its arm names, and older galaxies brought in unchanged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { galaxyModel, galaxyCatalogue, armLabels, galaxyCached, type GalaxySettings } from '../src/space/galaxy.ts';
import { GALAXY_OPTIONS, GALAXY_TIERS, SUMMARY_OPTIONS, clampOption, legacyShapeKey, summaryClamped } from '../src/space/galaxy-options.ts';
import { newDesign, designOf, designProblems, designWith, designKnown, designSet, summaryOf, armNames, armsPart, galaxyKeys, type GalaxyDesign } from '../src/space/galaxy-design.ts';
import { galaxyShapeKey, APPEARANCE_PARTS } from '../src/space/galaxy-look.ts';
import { pictureKey } from '../src/space/galaxy-pictures.ts';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { spaceSettingsOf } from '../src/world-model/world-settings.ts';

const SIX = { kind: 'invented' as const, seed: 4242, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };
const studio = (g: Omit<GalaxySettings, 'v' | 'design'> = SIX, names = 777): GalaxySettings => ({ ...g, v: 2, design: newDesign(g, names) });

test('the settings list: every setting on a track with its default, a band or a reason past nature, tiers; the six and the look from it (D901)', () => {
  const keys = new Set<string>();
  for (const o of GALAXY_OPTIONS) {
    assert.ok(!keys.has(o.key), `${o.key} once`);
    keys.add(o.key);
    assert.ok(o.min < o.max && o.default >= o.min && o.default <= o.max, `${o.key}: its default on its track`);
    // (A dial that only sets others, the kind, D912, has no tiers of its own: what it drives has.)
    assert.ok((o.tiers.length || o.drives?.length) && o.tiers.every((t) => GALAXY_TIERS.includes(t)), `${o.key}: its tiers`);
    for (const k of o.drives ?? []) assert.ok(GALAXY_OPTIONS.some((x) => x.key === k), `${o.key} drives ${k}`);
    // (The plan, section 9: "a test checks `past` on every continuous option".)
    if (o.type === 'number') assert.ok(typeof o.past === 'string' ? o.past.length > 10 : o.past[0] <= o.min && o.past[1] >= o.max, `${o.key}: past nature, a range beyond its track or why it has none`);
    if (o.band) assert.ok(o.band[0] <= o.band[1], `${o.key}: its band`);
  }
  assert.deepEqual(SUMMARY_OPTIONS.map((o) => o.summary).sort(), ['arms', 'bar', 'pitch', 'radiusLy', 'seed', 'systems']);
  assert.deepEqual(APPEARANCE_PARTS.map((p) => p.key), ['exposure', 'dust', 'young', 'gas', 'core', 'stars', 'background', 'glow']);
  // Today's clamping, exactly (the six as spaceSettingsOf held them before the list).
  const today = (g: Record<string, unknown>) => {
    const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
    return { seed: Math.round(num(g.seed, 1, 1e9, 1)), systems: Math.round(num(g.systems, 0, 5000, 600)), arms: Math.round(num(g.arms, 1, 8, 4)), pitch: num(g.pitch, 4, 40, 14), radiusLy: Math.round(num(g.radiusLy, 1000, 500000, 50000)), bar: g.bar !== false };
  };
  for (const g of [{}, SIX, { seed: 0.4, systems: -3, arms: 9.6, pitch: 3, radiusLy: 999.5, bar: 0 }, { seed: 2e9, systems: 5000.6, arms: 0, pitch: 40.5, radiusLy: 6e5, bar: false }, { seed: NaN, systems: '12', arms: Infinity, pitch: 22.25, radiusLy: 72500.5, bar: null }]) {
    assert.deepEqual(summaryClamped(g as Record<string, unknown>), today(g as Record<string, unknown>), JSON.stringify(g));
  }
  // Today's key of a shape, from the list.
  assert.equal(legacyShapeKey(SIX), 'own|4242|4|14|50000|1');
  assert.equal(galaxyShapeKey(SIX), 'own|4242|4|14|50000|1');
  assert.equal(pictureKey(SIX), 'v1|own|4242|4|14|50000|1');
  assert.equal(galaxyShapeKey({ ...SIX, kind: 'milkyway' }), 'milkyway');
  // The commands' words from it, as they were.
  const world = new World();
  cmd.seedProject(world, 'Galaxies');
  assert.throws(() => cmd.createSpaceMap(world, 'G', 'galaxy', undefined, { ...SIX, arms: 9 }), /^Error: A galaxy of your own has 1 to 8 arms wound at 4° to 40°, and a radius of 1,000 to 500,000 light-years\.$/);
  assert.throws(() => cmd.createSpaceMap(world, 'G', 'galaxy', undefined, { ...SIX, systems: 5001 }), /^Error: A galaxy map has up to 5,000 star systems\.$/);
});

test('each setting changes exactly its tiers\' keys (the plan, section 9)', () => {
  const g = { ...studio(), appearance: { exposure: 1, dust: 1, gas: 1, young: 1, core: 1, stars: 1, background: 1, glow: 1 } };
  const before = galaxyKeys(g);
  for (const o of GALAXY_OPTIONS) {
    const moved = structuredClone(g) as typeof g;
    if (o.summary) {
      const v = moved[o.summary];
      (moved as Record<string, unknown>)[o.summary] = typeof v === 'boolean' ? !v : clampOption(o, (v as number) + (o.whole ? 1 : (o.max - o.min) / 7));
    } else if (o.at.startsWith('look.')) (moved.appearance as Record<string, number>)[o.key] = clampOption(o, o.default + (o.max - o.min) / 5);
    // (The arms' course and where the star systems lie, D902: kept in the design alone.)
    else moved.design = designSet(moved.design!, o.key, o.default + (o.default >= o.max ? -1 : 1) * (o.max - o.min) / 5);
    const after = galaxyKeys(moved), changed = GALAXY_TIERS.filter((t) => after[t] !== before[t]);
    assert.deepEqual(changed, GALAXY_TIERS.filter((t) => o.tiers.includes(t)), `${o.key} changes ${changed.join(', ')}`);
  }
  // A rename changes the names alone; another names seed too.
  const renamed = structuredClone(g);
  armsPart(renamed.design!)!.names = { 1: 'The Long Arm' };
  assert.deepEqual(GALAXY_TIERS.filter((t) => galaxyKeys(renamed)[t] !== before[t]), ['names']);
});

test('a studio galaxy\'s record: kept by every command that rewrites the galaxy, checked when read, undone; today\'s galaxies read as before (D901)', async () => {
  const { invertDiffs } = await import('../src/world-model/schema.ts');
  const world = new World();
  cmd.seedProject(world, 'Galaxies');
  const g = studio();
  g.design!.face = { file: 'abc123.png', size: 2048, extent: 60000, shape: galaxyShapeKey(g), look: 1, at: '2026-12-18T10:00:00.000Z' };
  armsPart(g.design!)!.names = { 0: 'The Home Arm', 6: 'A Hidden Arm' };
  const id = cmd.createSpaceMap(world, 'Mine', 'galaxy', undefined, g).result;
  const read = () => spaceSettingsOf(world.get('map_space', id))!.galaxy!;
  assert.equal(read().v, 2);
  assert.deepEqual(read().design, g.design, 'the design kept as made');
  assert.deepEqual(designProblems(read().design, read()), []);
  // The six alone (the map's "Another galaxy"): the design kept, the six set on it, the face dropped with its shape.
  const r1 = cmd.setGalaxy(world, id, { ...SIX, seed: 4243 });
  assert.equal(read().v, 2);
  assert.equal(read().design!.seeds.look, 4243);
  assert.equal(read().design!.seeds.names, 777, 'the names seed kept');
  assert.deepEqual(armsPart(read().design!)!.names, { 0: 'The Home Arm', 6: 'A Hidden Arm' }, 'renames kept, a hidden arm\'s too');
  assert.equal(read().design!.face, undefined, 'a face of another shape is not kept');
  assert.ok(read().design!.hand.includes('seed'));
  world.applyDiffs(invertDiffs(r1.diffs));
  assert.equal(read().design!.face?.file, 'abc123.png', 'undone: the face back');
  // More star systems alone: the same shape, its face kept.
  cmd.setGalaxy(world, id, { ...read(), systems: 900 });
  assert.equal(read().design!.face?.file, 'abc123.png');
  assert.equal(read().design!.map.systems, 900);
  // Its look, its render and its picture made as before, the design kept.
  cmd.setGalaxyAppearance(world, id, { dust: 2 });
  cmd.setGalaxyBaked(world, id, true);
  assert.equal(read().design!.face?.file, 'abc123.png');
  assert.equal(read().appearance!.dust, 2);
  // The bar off and on: its part goes, and comes back with a new number (never reused).
  const barId = read().design!.parts.find((p) => p.type === 'bar')!.id;
  cmd.setGalaxy(world, id, { ...read(), bar: false });
  assert.equal(read().design!.parts.some((p) => p.type === 'bar'), false);
  cmd.setGalaxy(world, id, { ...read(), bar: true });
  assert.ok(read().design!.parts.find((p) => p.type === 'bar')!.id > barId);
  // The six worked out from the design when read (an older reader's six are not trusted over it).
  const row = world.get('map_space', id)!, o = JSON.parse(row.settings);
  o.space.galaxy.arms = 7;
  world.applyDiffs([{ table: 'map_space', op: 'update', before: row, after: { ...row, settings: JSON.stringify(o) } }] as never);
  assert.equal(read().arms, 4);
  // Today's galaxies: no record, read as always.
  const old = cmd.createSpaceMap(world, 'Old', 'galaxy', undefined, SIX).result;
  assert.deepEqual(spaceSettingsOf(world.get('map_space', old))!.galaxy, SIX);
  assert.equal(JSON.parse(world.get('map_space', old)!.settings).space.galaxy.v, undefined);
  cmd.setGalaxy(world, old, { ...SIX, systems: 50 });
  assert.deepEqual(spaceSettingsOf(world.get('map_space', old))!.galaxy, { ...SIX, systems: 50 });
});

test('a design checked and filled: on its tracks, parts whole and numbered once, the bar as its dial; a newer version\'s kept and drawn from its six (D901)', () => {
  const d = designOf({ gen: { shape: 0, names: 1 }, dials: { bar: 1, size: 9e9, winding: 'x' }, parts: [{ id: 3, type: 'arms', values: { count: 30 }, names: { 2: '  Tall Arm  ', x: 'no', 3: 5 } }, { id: 3, type: 'disc' }, { id: 1, type: 'comet' }], seeds: { look: 7.6, names: 0 }, hand: ['size', 'nonsense'], nextId: 2 }, SIX);
  assert.equal(d.dials.size, 500000);
  assert.equal(d.dials.winding, 14);
  assert.equal(d.seeds.look, 8);
  assert.equal(d.seeds.systems, 8, 'today\'s star systems from the pattern number');
  assert.equal(d.seeds.names, 1);
  assert.equal(armsPart(d)!.values!.count, 8);
  assert.deepEqual(armsPart(d)!.names, { 2: 'Tall Arm' });
  assert.deepEqual(d.parts.map((p) => p.type).sort(), ['arms', 'bar', 'disc', 'middle']);
  assert.equal(new Set(d.parts.map((p) => p.id)).size, d.parts.length);
  assert.ok(d.parts.every((p) => p.id < d.nextId));
  assert.deepEqual(d.hand, ['size']);
  assert.ok(designProblems({ gen: { shape: 0 } }, SIX).length > 0);
  // Nothing at all: a whole design from the six.
  assert.deepEqual(summaryOf(designOf({}, SIX)), { seed: SIX.seed, systems: SIX.systems, arms: SIX.arms, pitch: SIX.pitch, radiusLy: SIX.radiusLy, bar: true });
  // A design of a newer version: kept as it is, drawn from its six.
  const newer = { ...newDesign(SIX, 5), gen: { look: 1, shape: 9, systems: 0, names: 1 }, wings: 3 };
  assert.equal(designKnown(designOf(newer, SIX)), false);
  const world = new World();
  cmd.seedProject(world, 'Newer');
  const id = cmd.createSpaceMap(world, 'N', 'galaxy', undefined, SIX).result;
  const row = world.get('map_space', id)!, o = JSON.parse(row.settings);
  o.space.galaxy = { ...o.space.galaxy, v: 2, design: newer };
  world.applyDiffs([{ table: 'map_space', op: 'update', before: row, after: { ...row, settings: JSON.stringify(o) } }] as never);
  const g = spaceSettingsOf(world.get('map_space', id))!.galaxy!;
  assert.deepEqual(g.design, newer as unknown as GalaxyDesign, 'kept as it is');
  assert.deepEqual(galaxyModel(g), galaxyModel(SIX), 'drawn from its six');
  cmd.setGalaxy(world, id, { ...g, systems: 10 });
  assert.deepEqual(spaceSettingsOf(world.get('map_space', id))!.galaxy!.design, newer as unknown as GalaxyDesign, 'kept through a command');
});

test('arm names (names 1): from the names seed and the arm pattern\'s number; nothing else renames them; renames kept; none without arms (D901)', () => {
  const g = studio({ ...SIX, arms: 6 }), names = galaxyModel(g).arms.map((a) => a.name);
  assert.equal(names.length, 6);
  assert.equal(new Set(names).size, 6, 'each its own');
  assert.ok(names.every((n) => / Arm$/.test(n)));
  assert.deepEqual(names, armNames(g.design!, 6));
  // Frozen with names 1: a change shows here.
  assert.deepEqual(armNames(newDesign(SIX, 1), 4), ['Issaon Arm', 'Draar Arm', 'Vorix Arm', 'Brarux Arm']);
  // A new pattern number, size, bar or winding renames nothing; fewer or more arms keep the others' names.
  for (const patch of [{ seed: 99 }, { radiusLy: 9000 }, { bar: false }, { pitch: 33 }, { arms: 3 }, { arms: 8 }]) {
    const h = { ...g, ...patch, design: designWith(g.design!, { ...g, ...patch }) }, now = galaxyModel(h).arms.map((a) => a.name);
    const n = Math.min(now.length, names.length);
    assert.deepEqual(now.slice(0, n), names.slice(0, n), JSON.stringify(patch));
  }
  // Another names seed: other names; the same: the same names.
  assert.notDeepEqual(armNames(newDesign(SIX, 778), 4), armNames(newDesign(SIX, 777), 4));
  assert.deepEqual(armNames(newDesign({ ...SIX, seed: 1 }, 777), 4), armNames(newDesign(SIX, 777), 4));
  // Renamed: kept; the other arms' names do not move.
  const r = structuredClone(g);
  armsPart(r.design!)!.names = { 2: 'The Long Arm' };
  assert.deepEqual(galaxyModel(r).arms.map((a) => a.name), [...names.slice(0, 2), 'The Long Arm', ...names.slice(3)]);
  assert.equal(armLabels(galaxyModel(r))[2].name, 'The Long Arm');
  assert.equal(galaxyCached(r).arms[2].name, 'The Long Arm');
  // No arm pattern (a smooth galaxy, from a later step): no names, and the map's names of arms none.
  const smooth: GalaxyDesign = { ...g.design!, parts: g.design!.parts.filter((p) => p.type !== 'arms') };
  assert.deepEqual(armNames(smooth, 4), []);
  assert.deepEqual(armLabels({ ...galaxyModel(SIX), arms: [] }), []);
  // Step 3a's galaxies (version 1): shapes, star systems and their names stay today's, as made (D902).
  const g3a: GalaxySettings = { ...SIX, arms: 6, v: 2, design: newDesign({ ...SIX, arms: 6 }, 777, 1) };
  assert.deepEqual(galaxyModel(g3a).arms.map((a) => a.name), names, 'the same arm names as made since');
  assert.deepEqual(galaxyCatalogue(g3a), galaxyCatalogue({ ...SIX, arms: 6 }));
  assert.deepEqual(galaxyModel(g3a).arms.map((a) => ({ ...a, name: '' })), galaxyModel({ ...SIX, arms: 6 }).arms.map((a) => ({ ...a, name: '' })));
});

test('an older galaxy brought into the studio (names 0): everything as today, its arm names too, renames on top (D901)', () => {
  for (const six of [SIX, { ...SIX, seed: 7, systems: 50, arms: 1, pitch: 4, radiusLy: 1000 }, { ...SIX, seed: 987654321, arms: 8, pitch: 40, radiusLy: 500000, bar: false }]) {
    const g: GalaxySettings = { ...six, v: 2, design: newDesign(six, six.seed, 0) };
    assert.deepEqual(galaxyModel(g), galaxyModel(six));
    assert.deepEqual(armLabels(galaxyModel(g)), armLabels(galaxyModel(six)));
    assert.deepEqual(galaxyCatalogue(g), galaxyCatalogue(six));
    assert.equal(galaxyShapeKey(g), galaxyShapeKey(six));
    assert.equal(pictureKey(g), pictureKey(six));
  }
  const g: GalaxySettings = { ...SIX, v: 2, design: newDesign(SIX, 1, 0) };
  armsPart(g.design!)!.names = { 1: 'Ours' };
  assert.deepEqual(galaxyModel(g).arms.map((a) => a.name), galaxyModel(SIX).arms.map((a, k) => (k === 1 ? 'Ours' : a.name)));
});
