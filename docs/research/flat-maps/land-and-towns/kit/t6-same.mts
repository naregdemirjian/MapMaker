// Step T6's check that small cities come out as they did: five cities made with the Town tool's plan (no layout) on
// hills by the sea, built whole and in part, each told by its count and a sum over every thing.
//   node t6-same.mts <app folder with src/>      (run it on the state before and on the state after, compare the lines)
import { join, resolve } from 'node:path';
const S = resolve(process.argv[2] ?? '.') + '/src/', at = (p: string) => import(join(S, p));
const { World } = await at('world-model/world.ts'), cmd = await at('domain/commands.ts'), flat = await at('domain/flat.ts'), G = await at('domain/flat-ground.ts'), P = await at('domain/flat-town-parts.ts'), T = await at('domain/flat-town-plan.ts'), W = await at('domain/flat-town-ways.ts');
const sum = (w: any, id: string) => { let h = 0, n = 0; flat.eachThing(w, id, (t: any) => { const x = JSON.stringify([t.id, t.kind, t.layer, t.name, t.props, t.geom]); let k = 0; for (let i = 0; i < x.length; i++) k = (Math.imul(k, 31) + x.charCodeAt(i)) | 0; h = (h + k) | 0; n++; }); return `${n} things, sum ${h}`; };
let town = '';
// (A town's roll is drawn from its id, which is made by lot: the lot is held still, so that two runs give the same towns.)
const still = () => { let k = 7; const draw = () => (k = (Math.imul(k, 1103515245) + 12345) >>> 0); Math.random = () => draw() / 4294967296; const c = globalThis.crypto as any; Object.defineProperty(globalThis, 'crypto', { configurable: true, value: { getRandomValues: (a: any) => { for (let i = 0; i < a.length; i++) a[i] = draw() >>> 8; return a; }, randomUUID: () => `${draw().toString(16).padStart(8, '0')}-0000-4000-8000-${draw().toString(16).padStart(12, '0')}`, subtle: c?.subtle } }); };
function city(seed: number, change: (t: any) => any) {
  still();
  const w = new World(); cmd.seedProject(w, 'Town');
  const id = flat.createFlatPlan(w, { name: 'City', width: 8000, height: 6000, ground: true }).result;
  G.applyRecipe(w, id, 'coast-west', seed, 120);
  flat.addThings(w, id, [{ kind: 'road', props: { cls: 'main' }, geom: [-600, 2400, -500, 900, -200, -1800] }, { kind: 'river', props: { source: 12, mouth: 34 }, geom: [900, 2900, 200, 1400, -900, 500, -2600, 200] }], 'Drawn');
  const rings = P.ringsWith(P.strokeRings([[-2600, 300], [-1700, 500], [-700, 300], [100, -100]], 650), P.strokeRings([[-2300, -500], [-1400, -700], [-400, -600]], 550));
  town = T.newTown(w, id, rings).result;
  // (Since step T4 a new city starts on eased ground: left as it lies here, as cities before it were.)
  T.changeTown(w, id, town, (t: any) => { const { ground: _g, ...rest } = t.rest; return { ...t, rest }; }, 'the ground left');
  const parts: any[] = [['Downtown', P.strokeRings([[-1750, 100], [-1350, 60]], 330)], ['Harbour blocks', P.strokeRings([[-2650, 700], [-2700, 100], [-2450, -500]], 420)], ['North terraces', [[-2050, 520, -1200, 1300, -700, 1200, -800, 420, -1200, 480]]], ['Hill houses', P.strokeRings([[-300, 200], [200, 0]], 430)], ['Round suburb', P.strokeRings([[-800, -700], [-300, -750]], 430)]];
  for (const [name, r] of parts) T.changeTown(w, id, town, (t: any) => ({ ...t, parts: [...t.parts, { id: T.nextPart(t), name, rings: r, way: W.wayCalled(w, name)?.way.id ?? '', dials: { ...W.MIDDLE }, seed: 1 }] }), 'a part');
  T.changeTown(w, id, town, (t: any) => change({ ...t, parts: t.parts.map((p: any) => { const n = T.wishNow(w, t, p.id), pattern = p.name === 'Round suburb' ? 'rings' : p.name === 'Hill houses' ? 'slope' : p.name === 'North terraces' ? 'closes' : null; return pattern ? { ...p, own: { recipe: n.recipe, numbers: { ...n.numbers, pattern } } } : p; }) }), 'patterns');
  return { w, id };
}
const cases: Array<[string, number, (t: any) => any]> = [['to the centre', 7, (t) => t], ['crossing', 7, (t) => ({ ...t, mains: 'grid', every: 600 })], ['a middle and an edge', 11, (t) => ({ ...t, mains: 'middle', centre: [-1200, 0], edge: true, clear: [[-1000, 100, -800, 100, -800, 300, -1000, 300]] })], ['none', 3, (t) => ({ ...t, mains: 'none' })]];
for (const [name, seed, change] of cases) {
  const { w, id } = city(seed, change), t0 = performance.now();
  const tryIt = (what: string, fn: () => void) => { try { fn(); console.log(`${what}: ${sum(w, id)}`); } catch (e: any) { console.log(`${what}: ${e.message}`); } };
  T.buildTownOnMap(w, id, town, 'all');
  const t1 = performance.now();
  console.log(`${name}: whole ${sum(w, id)}`);
  console.error(`${Math.round(t1 - t0)} ms`);
  T.changeTown(w, id, town, (t: any) => ({ ...t, parts: t.parts.map((p: any, k: number) => (k === 0 ? { ...p, way: 'slabs' } : k === 2 ? { ...p, seed: 5 } : p)) }), 'other');
  tryIt('   two parts again', () => T.buildTownOnMap(w, id, town, ['p1', 'p3']));
  tryIt('   all anew', () => T.buildTownOnMap(w, id, town, 'all', { anew: true }));
}
