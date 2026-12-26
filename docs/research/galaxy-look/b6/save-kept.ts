// The kept galaxies of the test galaxy6-kept.test.ts (D3029), saved by the versions of the program that made them: one project, begun by the version before
// the Galaxy Studio and opened by each later one in turn, as a user's is; each makes its galaxy as its own studio did. Once, for good:
//   for each of 5c7082c2^ 5c7082c2 b8533227 9c4a676e 95493eac 531dcab0 76aecb56 d69c37a0:  git archive <commit> into <old>/<n>-<commit> (node_modules linked), then
//   node --disable-warning=ExperimentalWarning docs/research/galaxy-look/b6/save-kept.ts <old>/<n>-<commit> <projects folder> <kept.json>
import { basename, join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const [root, projects, told] = process.argv.slice(2), at = (p: string): Promise<any> => import(pathToFileURL(join(root, 'src', p)).href), n = Number(basename(root)[0]);
const cmd = await at('domain/commands.ts'), { World } = await at('world-model/world.ts'), { ProjectRegistry } = await at('server/projects.ts'), design = await at('space/galaxy-design.ts').catch(() => null);
const reg = new ProjectRegistry(projects); if (!reg.list().length) reg.create('Kept galaxies');
const db = reg.get(reg.list()[0].id), w = World.fromSnapshot(db.snapshot()), run = (r: any): any => { db.commit(r.label, r.diffs, db.journalState().head); return r.result; };
const make = (name: string, g: any): string => run(cmd.createSpaceMap(w, name, 'galaxy', undefined, g)), six = (seed: number, more = {}): any => ({ kind: 'invented', seed, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true, ...more });
const studio = (g: any, names: number, version?: number): any => ({ ...g, v: 2, design: version === undefined ? design.newDesign(g, names) : design.newDesign(g, names, version) });
const galaxyOf = (id: string): any => JSON.parse(w.get('map_space', id).settings).space.galaxy, byName = (name: string): any => w.all('map_space').find((s: any) => s.name === name);
const hold = (space: string, stars: number[]): void => { const e = run(cmd.createEntity(w, { type_id: 'polity', name: `Veyra ${n}`, color: '#c04040' })); run(cmd.holdStars(w, { spaceId: space, stars, entity: e, mode: { kind: 'always' } })); };
if (!design) {
  hold(make('Six numbers', six(41, { arms: 3, bar: false })), [1012, 1013, 1040]); make('Six numbers, opened later', six(42));
  make('The Milky Way of before', { kind: 'milkyway', seed: 1, systems: 600, arms: 4, pitch: 13, radiusLy: 50000, bar: true });
} else {
  const id = make(`Look ${design.DESIGN_GEN.look}, version ${n}`, studio(six(100 + 7 * n, { arms: 2 + (n % 4), pitch: 12 + n }), 5000 + n)); if (n === 3) hold(id, [1004, 1005, 1190]);
}
if (n === 7) {
  // one from before the studio, opened in the studio and applied (`galaxyToUse`); the Milky Way of new maps; one with all a studio galaxy can have
  const old = byName('Six numbers, opened later'), k = galaxyOf(old.id); run(cmd.setGalaxy(w, old.id, { ...studio(k, k.seed, 0), radiusLy: 62000 }));
  make('The Milky Way of new maps', { kind: 'milkyway', layout: 2, seed: 1, systems: 600, arms: 4, pitch: 13, radiusLy: 50000, bar: true });
  const { applyStart, startById, variations } = await at('space/galaxy-starts.ts'), { addRing } = await at('space/galaxy-rings.ts'), { addLittle } = await at('space/galaxy-around.ts'), g = studio(six(300), 77);
  let d = design.designLock(design.designSet(addLittle(addRing(applyStart(g.design, startById('ngc1300')), 1)), 'winding', 31), 'winding', true);
  d = { ...d, touches: [{ id: 1, what: 'tint', tint: '#46c8c0', size: 8000, strength: 0.5, soft: 0.5, pts: [0, 0, 20000, 0] }] }; const sixOf = (x: any): any => ({ ...design.summaryOf(x), kind: 'invented', v: 2, design: x });
  make('All a studio galaxy has', sixOf(d));
  // what the studio kept on closing: a new galaxy not made into a map yet, its undo with it; changes to a kept map, not applied
  const { newStudioGalaxy, writeStudioDraft, galaxyCore } = await at('ui/studio-drafts.ts'), { record, emptyUndo, undoStep } = await at('ui/undo.ts'), { designLabel } = await at('ui/galaxy-studio-model.ts'), kept = new Map<string, string>();
  (await at('ui/drafts.ts')).draftsUse({ project: () => 'p', storage: () => ({ getItem: (x: string) => kept.get(x) ?? null, setItem: (x: string, v: string) => void kept.set(x, v), removeItem: (x: string) => void kept.delete(x) }) });
  const draft = (target: string, base: any): void => {
    const steps = [(x: any) => applyStart(x, startById('m101')), (x: any) => design.designSet(x, 'birth', 1.8), (x: any) => variations(x, 1, 'little')[0].design, (x: any) => design.designSet(x, 'size', 70000)]; let undo = emptyUndo(), now = base;
    steps.forEach((f, i) => { const next = sixOf(f(now.design)); undo = record(undo, `s${i}`, { g: now, name: 'Kept' }, { g: next, name: 'Kept' }, designLabel, 5000 * i); now = next; }); const back = undoStep(undo)!;
    writeStudioDraft('galaxy', target, { v: 1, base, work: back.value.g, name: 'Kept', undo: back.state, step: 'arms', savedAt: 1 });
  };
  const own = byName('Look 5, version 7'); draft('new', newStudioGalaxy(7)); draft(own.id, galaxyCore(galaxyOf(own.id)));
  // the name each galaxy's shape goes by: pictures and renders are kept under it
  const { galaxyShapeKey } = await at('space/galaxy-look.ts'), shapes = Object.fromEntries(w.all('map_space').filter((s: any) => JSON.parse(s.settings).space?.catalogue === 'galaxy').map((s: any) => [s.name, galaxyShapeKey(galaxyOf(s.id))]));
  writeFileSync(told, `${JSON.stringify({ shapes, drafts: Object.fromEntries(kept) }, null, 1)}\n`);
}
console.log(basename(root), w.all('map_space').map((s: any) => s.name).slice(-3).join('; ')); db.close?.();
