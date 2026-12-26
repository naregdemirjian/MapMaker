// A new galaxy against a kept one (D3029; the user, 26 December 2026): a galaxy made since the new look is in the software has it,
// one kept before keeps the look it has for ever. On a project really kept: begun by the version before the Galaxy Studio and
// opened by seven later ones in turn, each of which made its galaxies in it (docs/research/galaxy-look/b6/save-kept.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import * as cmd from '../src/domain/commands.ts';
import { copyMap } from '../src/domain/map-ops.ts';
import { ProjectRegistry } from '../src/server/projects.ts';
import { galaxyCatalogue, galaxyModel, type GalaxySettings } from '../src/space/galaxy.ts';
import { designSet, newDesign, summaryOf, type GalaxyDesign } from '../src/space/galaxy-design.ts';
import { galaxyShapeKey } from '../src/space/galaxy-look.ts';
import { applyStart, fromDesign, startById, variations } from '../src/space/galaxy-starts.ts';
import { startPicture } from '../src/space/galaxy6-starts.ts';
import { draws6, newMilkyWay } from '../src/space/galaxy6-view-on.ts';
import { draftsUse } from '../src/ui/drafts.ts';
import { store } from '../src/ui/store.ts';
import { galaxyCore, galaxyToUse, keptGalaxy, newStudioGalaxy, readStudioDraft, type StudioDraft } from '../src/ui/studio-drafts.ts';
import { World } from '../src/world-model/world.ts';
import { spaceSettingsOf } from '../src/world-model/world-settings.ts';

const KEPT = JSON.parse(readFileSync('test/fixtures/galaxies-kept.json', 'utf8')) as { shapes: Record<string, string>; drafts: Record<string, string> };
const NEW = ['The Milky Way of new maps'], STUDIO = ['Look 1, version 2', 'Look 2, version 3', 'Look 3, version 4', 'Look 4, version 5', 'Look 5, version 6', 'Look 5, version 7', 'All a studio galaxy has'];
/** From before the studio, or drawn by the shape of before it: six numbers alone; opened in the studio and applied; made by its first days. */
const SIX = ['Six numbers', 'Six numbers, opened later', 'Look 1, version 1'];

/** The kept project opened by the software as it is now, and what a user does to it: each command saved, as the app saves it. */
function project(then: (p: ReturnType<typeof opened>) => void): void {
  const root = mkdtempSync(join(tmpdir(), 'mapmaker-kept-'));
  try { then(opened(root)); } finally { rmSync(root, { recursive: true, force: true }); }
}
function opened(root: string) {
  const dir = join(root, 'Kept galaxies.mapmaker'); mkdirSync(dir); writeFileSync(join(dir, 'project.db'), gunzipSync(readFileSync('test/fixtures/galaxies-kept.db.gz')));
  const db = new ProjectRegistry(root).get('Kept galaxies'), w = World.fromSnapshot(db.snapshot()); store.world = w; let steps = 0;
  const run = <T>(r: cmd.CommandResult<T>): T => { db.commit(r.label, r.diffs, db.journalState().head); steps++; return r.result; };
  const id = (name: string): string => w.all('map_space').find((s) => s.name === name)!.id, read = (x: string): World => (void x, World.fromSnapshot(db.snapshot()));
  return {
    id, run, w,
    /** A map's galaxy as it is, and as saved and read back: the same. */
    galaxy: (x: string): GalaxySettings => { const now = spaceSettingsOf(w.get('map_space', x))!.galaxy!; assert.deepEqual(spaceSettingsOf(read(x).get('map_space', x))!.galaxy, now, 'saved and read back'); return now; },
    /** The map's settings as the file has them, to the letter. */
    text: (x: string): string => read(x).get('map_space', x)!.settings,
    /** The studio's Apply, or Use for a new map (`applyGalaxy`). */
    apply: (g: GalaxySettings, x: string | null): string => { const { g: use } = galaxyToUse(g, x); if (x) { run(cmd.setGalaxy(w, x, use, undefined)); return x; } return run(cmd.createSpaceMap(w, 'Another', 'galaxy', undefined, use as never)); },
    copy: (x: string): string => run(copyMap(w, x)),
    undoAll: (): void => { for (; steps > 0; steps--) w.applyDiffs(db.undo()!.diffs); },
  };
}
const asG = (d: GalaxyDesign): GalaxySettings => ({ ...summaryOf(d), kind: 'invented', v: 2, design: d });
/** What a user does to a galaxy in the studio: a dial, another start, a variation. */
const DONE: Array<[string, (d: GalaxyDesign) => GalaxyDesign]> = [['a dial', (d) => designSet(d, 'size', 71000)], ['another start', (d) => applyStart(d, startById('m101')!)], ['a variation', (d) => variations(d, 1, 'little')[0].design]];

test('a project kept before: every galaxy in it has the look it had, under the name its pictures are kept by; the Milky Way of new maps the new one', () => project(({ id, galaxy }) => {
  assert.deepEqual(Object.keys(KEPT.shapes).sort(), [...SIX, ...STUDIO, ...NEW, 'The Milky Way of before'].sort());
  for (const [name, shape] of Object.entries(KEPT.shapes)) { const g = galaxy(id(name)); assert.equal(draws6(g), NEW.includes(name), name); assert.equal(galaxyShapeKey(g), shape, name); assert.equal(startPicture(g), null, name); }
}));

test('a studio galaxy kept before and changed in the studio, copied, saved and read back: the old look; all undone, the same to the letter', () => project(({ id, galaxy, apply, copy, text, undoAll }) => {
  for (const name of STUDIO) {
    const x = id(name), was = text(x), look = galaxy(x).design!.gen.look;
    for (const [what, f] of DONE) { const work = keptGalaxy(x)!; apply(asG(f(work.design!)), x); for (const y of [x, copy(x)]) { const g = galaxy(y); assert.equal(g.design!.gen.look, look, `${name}: ${what}`); assert.equal(draws6(g), false, `${name}: ${what}`); } }
    // (whatever design it is given)
    apply(asG(newDesign(summaryOf(galaxy(x).design!), 5)), x); assert.equal(galaxy(x).design!.gen.look, look, name); assert.equal(draws6(galaxy(x)), false, name);
    undoAll(); assert.equal(text(x), was, name);
  }
}));

test('one from before the studio, opened in the studio and applied: the old look; undone, the same to the letter', () => project(({ id, galaxy, apply, copy, text, run, w, undoAll }) => {
  for (const name of SIX) {
    const x = id(name), was = text(x); apply({ ...keptGalaxy(x)!, radiusLy: 71000 }, x); assert.equal(galaxy(x).radiusLy, 71000);
    for (const y of [x, copy(x)]) assert.equal(draws6(galaxy(y)), false, name);
    // (another pattern asked for on the map itself; and a new galaxy's design, which the studio never gives it)
    run(cmd.setGalaxy(w, x, { ...galaxy(x), seed: 9 } as never)); assert.equal(draws6(galaxy(x)), false, name);
    undoAll(); assert.equal(text(x), was, name); run(cmd.setGalaxy(w, x, asG(newDesign({ ...summaryOf(newStudioGalaxy(3).design!) }, 4)) as never)); assert.equal(draws6(galaxy(x)), false, name); undoAll(); assert.equal(text(x), was, name);
  }
}));

test('made in the studio now: the new look, whatever is done to it, copied, undone, saved and read back', () => project(({ galaxy, apply, copy, w }) => {
  const x = apply(newStudioGalaxy(7), null); assert.ok(draws6(galaxy(x))); assert.equal(galaxy(x).design!.gen.look, 6);
  for (const [what, f] of DONE) { apply(asG(f(keptGalaxy(x)!.design!)), x); for (const y of [x, copy(x)]) assert.ok(draws6(galaxy(y)), what); }
  assert.ok(w.all('map_space').filter((s) => draws6(spaceSettingsOf(s)?.galaxy)).length > 4);
}));

test('a kept galaxy taken for a new one gives its numbers, not its look; and a new one taken for a kept map likewise', () => project(({ id, galaxy, apply }) => {
  for (const name of STUDIO) {
    const theirs = galaxy(id(name)).design!, taken = fromDesign(newStudioGalaxy(7).design!, theirs), x = apply(asG(taken), null), g = galaxy(x);
    assert.ok(draws6(g), name); for (const k of ['size', 'winding', 'bar'] as const) assert.equal(g.design!.dials[k], theirs.dials[k], `${name}: ${k}`);
    const back = apply(asG(fromDesign(theirs, applyStart(newStudioGalaxy(8).design!, startById('m51')!))), id(name)); assert.equal(draws6(galaxy(back)), false, name);
  }
}));

test('"Make one now": a galaxy of the new look, the same for the same variation and settings', () => project(({ galaxy, run, w }) => {
  const six = { seed: 41, systems: 600, arms: 3, pitch: 21, radiusLy: 40000, bar: true }, make = (seed: number): GalaxySettings => galaxy(run(cmd.createSpaceMap(w, 'At once', 'galaxy', undefined, { ...six, seed, kind: 'invented', v: 2, design: newDesign({ ...six, seed }, seed) })));
  const [a, b, c] = [make(41), make(41), make(42)], stars = (g: GalaxySettings): string => JSON.stringify(galaxyCatalogue(g).stars.slice(0, 700).map((s) => [s.name, s.x, s.y, s.z])), names = (g: GalaxySettings): string[] => galaxyModel(g).arms.map((x) => x.name);
  assert.ok(draws6(a)); assert.deepEqual(a, b); assert.equal(stars(a), stars(b)); assert.deepEqual(names(a), names(b)); assert.notEqual(galaxyShapeKey(a), galaxyShapeKey(c)); assert.notEqual(stars(a), stars(c));
}));

test('a new galaxy left unfinished before: the new look in it and in every step of its undo; changes to a kept map stay in the old', () => project(({ id, galaxy, apply }) => {
  const own = Object.keys(KEPT.drafts).map((k) => k.split('.').at(-1)!).find((k) => k !== 'new')!; assert.equal(own, id('Look 5, version 7'));
  draftsUse({ project: () => 'p', storage: () => ({ getItem: (k: string) => KEPT.drafts[k] ?? null, setItem: () => undefined, removeItem: () => undefined }), dropped: () => undefined });
  const all = (d: StudioDraft<GalaxySettings>): GalaxySettings[] => [d.base, d.work, ...[...d.undo.undo, ...d.undo.redo].flatMap((e) => [e.before, e.after]).map((v) => (v as unknown as { g: GalaxySettings }).g)];
  const fresh = readStudioDraft<GalaxySettings>('galaxy', 'new')!, theirs = readStudioDraft<GalaxySettings>('galaxy', own)!;
  assert.equal(all(fresh).length, 10); for (const g of all(fresh)) assert.ok(draws6(g)); for (const g of all(theirs)) assert.equal(draws6(g), false);
  // (all else in it as it was left)
  const was = JSON.parse(Object.entries(KEPT.drafts).find(([k]) => k.endsWith('.new'))![1]) as StudioDraft<GalaxySettings>, old = (o: unknown): string => JSON.stringify(o).replaceAll('"look":6,"shape"', '"look":5,"shape"'); assert.equal(old(fresh), JSON.stringify(was));
  // used straight from the note after closing, which has the draft as it was kept
  assert.ok(draws6(galaxy(apply(was.work, null)))); assert.equal(draws6(galaxy(apply(theirs.work, own))), false); assert.ok(galaxyCore(theirs.work).design);
}));

test('the Milky Way: of new maps the new look, of a map before the old, also with its star systems elsewhere', () => project(({ id, galaxy, run, w }) => {
  for (const [name, now] of [['The Milky Way of before', false], ['The Milky Way of new maps', true]] as const) { const x = id(name); run(cmd.setGalaxy(w, x, { ...galaxy(x), seed: 2 } as never)); assert.equal(draws6(galaxy(x)), now, name); }
  assert.ok(draws6(galaxy(run(cmd.createSpaceMap(w, 'New', 'galaxy', undefined, { kind: 'milkyway', seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true, ...newMilkyWay() })))));
}));
