// One real edit on the built harbour city: what changes, what stays, how long it takes.
import { join } from 'node:path';
import { City, ROOT, flat, F, blob, type Part } from './lib.mts';
import { px, city, parts, peaks, start, build, blocksOf, gardens } from './c1.mts';
const which = process.argv[2], say = console.log; console.log = () => {};
const c = new City(join(ROOT, 'e' + which), 'after'); start(c); const bl = build(c);
const read = () => { const m = new Map<string, string>(); flat.eachThing(c.w, c.id, (t: any) => m.set(t.id, JSON.stringify([t.kind, t.name, t.geom, t.props]))); return m; };
const before = read(), t0 = performance.now(); let quarters = 0;
const again = (gone: any[], make: any[], ps: Part[]) => { for (const b of gone) c.save(F.takeOutFill(c.w, c.id, b.fill)); quarters += make.length; c.build(make, ps, gardens, 3); };
if (which === 'A') { // one part, another way: Terraces -> towers
  const ps = parts.map((p) => (p.name === 'Terraces' ? { ...p, way: 'towers', numbers: { floors: [8, 45] as any } } : p)), q = bl.filter((b: any) => b.part?.name === 'Terraces'); again(q, q, ps);
} else if (which === 'B') { // an avenue drawn right through built quarters and over the river
  c.road([...px(588, 392), ...px(690, 446), ...px(812, 510), ...px(905, 520)], 'main', 34);
  const now = blocksOf(c), key = (b: any) => `${Math.round(b.area / 50)} ${Math.round(b.cx / 5)} ${Math.round(b.cy / 5)}`, old = new Set(bl.map(key)), nw = new Set(now.map(key)); again(bl.filter((b: any) => !nw.has(key(b)) && b.fill), now.filter((b: any) => !old.has(key(b))), parts);
} else if (which === 'C') { // the peak pulled up and moved, a second one set across the river
  c.skyline([{ x: px(760, 635)[0], y: px(760, 635)[1], height: 620, reach: 1500 }, { x: px(690, 500)[0], y: px(690, 500)[1], height: 260, reach: 900 }], { low: 45 });
} else if (which === 'D') { // a great building of one's own set down, its quarter closed round it
  const p = px(735, 640), g = blob(p[0], p[1], 190, 150, 0, -0.7, 0).map((v) => Math.round(v * 10) / 10); c.add([{ kind: 'building', props: { cls: 'hall', height: 55 }, geom: g }], 'Arena');
  const { T } = await import('./lib.mts'); const q = bl.filter((b: any) => b.fill && T.pointInRing(b.ring, p[0], p[1])); again(q, q, parts);
}
const ms = performance.now() - t0, after = read(); let same = 0, changed = 0, gone = 0, fresh = 0;
for (const [k, v] of before) { const a = after.get(k); if (a === undefined) gone++; else if (a === v) same++; else changed++; } for (const k of after.keys()) if (!before.has(k)) fresh++;
console.log = say; console.log(which, JSON.stringify({ seconds: +(ms / 1000).toFixed(2), quarters, things: before.size, same, changed, gone, fresh })); const l = console.log; console.log = () => {}; c.done(); console.log = l;
