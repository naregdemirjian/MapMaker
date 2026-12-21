// The Galaxy Studio's rings (step 11a, D917; the plan D488, the Extras step's Ring card, L25): kept in the design as parts,
// checked when read; placed by the bar (nuclear within a quarter of it, inner at its ends, outer about 2.2 times it);
// drawn as a closed field, clouds and a dust lane; a galaxy without rings as before; adding a ring moves no star system.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { galaxyModel, galaxyCatalogue, galaxyLookOf, type GalaxySettings } from '../src/space/galaxy.ts';
import { newDesign, designOf, designProblems, shapeKeyOf, galaxyKeys, type GalaxyDesign } from '../src/space/galaxy-design.ts';
import { addRing, removeRing, setRing, ringParts, ringsOfDesign, ringLetters, RING_OPTIONS, MOST_RINGS, BAR_HALF } from '../src/space/galaxy-rings.ts';
import { ringPieces, ringClouds, ringLightAt, ringAt } from '../src/space/galaxy-ring-light.ts';
import { cloudsAndDust5 } from '../src/space/galaxy-dust.ts';
import { galaxyDifferences } from '../src/ui/galaxy-studio-model.ts';
import type { StudioModel } from '../src/space/galaxy-shape.ts';

const SIX = { kind: 'invented' as const, seed: 4242, systems: 600, arms: 2, pitch: 14, radiusLy: 50000, bar: true };
const of = (d: GalaxyDesign): GalaxySettings => ({ ...SIX, v: 2, design: d });

test('rings are parts of the design: added, set, taken away; kept and checked when read; at most four; none on today\'s shape (D917)', () => {
  const d0 = newDesign(SIX, 7);
  const d1 = addRing(d0, 1), id = d1.nextId - 1;
  assert.deepEqual(ringParts(d1).map((p) => [p.id, p.values]), [[id, { where: 1 }]]);
  const d2 = setRing(setRing(d1, id, 'ringLight', 9), id, 'ringWhere', 2.4);
  assert.deepEqual(ringParts(d2)[0].values, { where: 2, light: 4 }, 'held on their tracks');
  assert.deepEqual(designProblems(d2, SIX), [], 'kept as it should be');
  const read = designOf(JSON.parse(JSON.stringify({ ...d2, parts: [...d2.parts, { id: 90, type: 'ring', values: { where: 7, oval: 'x', dust: -1 } }] })), SIX);
  assert.deepEqual(ringParts(read).at(-1)!.values, { where: 2, dust: 0 });
  let many = d0;
  for (let i = 0; i < 6; i++) many = addRing(many, 0);
  assert.equal(ringParts(many).length, MOST_RINGS);
  assert.equal(ringParts(designOf({ ...many, parts: [...many.parts, { id: 99, type: 'ring' }] }, SIX)).length, MOST_RINGS);
  const old = newDesign(SIX, 7, 0);
  assert.equal(addRing(old, 1), old, 'today\'s shape draws no rings');
  assert.equal(ringParts(designOf({ ...old, parts: [...old.parts, { id: 9, type: 'ring' }] }, SIX)).length, 0);
  // Taken away: the shape as before (its key), the next part's number kept (never reused).
  const back = removeRing(d1, id);
  assert.equal(shapeKeyOf(of(back)), shapeKeyOf(of(d0)));
  assert.equal(back.nextId, d0.nextId + 1);
  for (const o of RING_OPTIONS) assert.ok(o.min < o.max && o.default >= o.min && o.default <= o.max && (typeof o.past === 'string' ? o.past.length > 10 : o.past[0] <= o.min && o.past[1] >= o.max), o.key);
});

test('a galaxy without rings is drawn as before: no rings in its model, its keys and look as before; with one, look 5 (D917)', () => {
  const d0 = newDesign(SIX, 7), m0 = galaxyModel(of(d0)) as StudioModel;
  assert.equal('rings' in m0, false);
  assert.equal(ringClouds(m0, 5).length, 0);
  assert.equal(ringPieces(m0).young.length, 0);
  const d1 = addRing(d0, 1), k0 = galaxyKeys(of(d0)), k1 = galaxyKeys(of(d1));
  assert.notEqual(k1.shape, k0.shape);
  assert.equal(k1.names, k0.names);
  assert.equal(k1.light, k0.light);
  // The clouds of a galaxy with a ring: those without it, then the ring's.
  const c0 = cloudsAndDust5(m0, 5), m1 = galaxyModel(of(d1)) as StudioModel, c1 = cloudsAndDust5(m1, 5);
  assert.deepEqual(c1.subarray(0, c0.length), c0);
  assert.equal(c1.length - c0.length, ringClouds(m1, 5).length);
  // A lens-shaped galaxy (no arms: look 4) with a ring is drawn by look 5, which draws rings.
  const lens = { ...d0, dials: { ...d0.dials, kind: -2 } };
  assert.equal(galaxyLookOf(of(lens)), 4);
  assert.equal(galaxyLookOf(of(addRing(lens, 2))), 5);
});

test('rings placed by the bar (L25): nuclear within a quarter of it, inner at its ends along it, outer about 2.2 times it across it (D917)', () => {
  let d = newDesign(SIX, 7);
  d = addRing(addRing(addRing(d, 0), 1), 2);
  const m = galaxyModel(of(d)) as StudioModel, half = m.bar!.half, theta = Math.PI - m.bar!.angle * Math.PI / 180;
  assert.ok(Math.abs(half - SIX.radiusLy * BAR_HALF) < 1);
  const [nuc, inn, out] = m.rings!;
  assert.ok(nuc.r <= half / 4, `nuclear ${nuc.r} within a quarter of ${half}`);
  assert.ok(Math.abs(inn.r / half - 1) < 0.08, `inner ${inn.r / half} of the bar`);
  assert.ok(Math.abs(out.r / half - 2.2) < 0.15, `outer ${out.r / half} of the bar`);
  const way = (a: number) => Math.abs(Math.cos(a - theta));
  assert.ok(way(inn.angle) > 0.999, 'the inner ring along the bar');
  assert.ok(way(out.angle) < 0.16, 'the outer ring across it');
  assert.ok(inn.axis > 0.6 && inn.axis < 0.9 && nuc.axis > inn.axis, 'drawn out a little, the nuclear rounder');
  // Without a bar: placed by the bar it would have.
  const nb = galaxyModel(of(addRing(newDesign({ ...SIX, bar: false }, 7), 1))) as StudioModel;
  assert.ok(Math.abs(nb.rings![0].r / (SIX.radiusLy * BAR_HALF) - 1) < 0.08);
  // A smooth galaxy keeps little of a ring; a lens-shaped one's still shows new stars of its own.
  const lens = galaxyModel(of(addRing({ ...d, parts: d.parts.filter((p) => p.type !== 'ring'), dials: { ...d.dials, kind: -2, birth: 0.04 } }, 1))) as StudioModel;
  assert.ok(lens.rings![0].young * 0.04 > inn.young * 0.2, 'its own share of new stars');
  assert.deepEqual(ringLetters(d), { before: '(R)', inner: '(r)' });
});

test('a ring drawn: its field a closed loop as bright as its strength all round; its clouds carry its young light; the painter\'s formula agrees (D917)', () => {
  const d = setRing(addRing(newDesign(SIX, 7), 1), 8, 'ringClumps', 0);
  const m = galaxyModel(of(d)) as StudioModel, g = m.rings![0];
  const { young, old } = ringPieces(m), n = young.length / 8;
  assert.ok(n > 30);
  // (Each piece's tent reaches its neighbours: back of the first is the last's distance, so the loop is closed.)
  const [x0, y0] = [young[0], young[1]], [xl, yl] = [young[(n - 1) * 8], young[(n - 1) * 8 + 1]];
  assert.ok(Math.abs(young[3] - Math.hypot(x0 - xl, y0 - yl)) < 1e-6 * g.r);
  for (let i = 0; i < n; i++) assert.ok(young[i * 8 + 6] > 0 && old[i * 8 + 6] > 0);
  const [px, py] = ringAt(g, 1.1), at = ringLightAt(m.rings!, px, py), off = ringLightAt(m.rings!, px * 1.6, py * 1.6);
  assert.ok(at.young > g.young * 0.5 && off.young < at.young * 0.01, `on the ring ${at.young}, off it ${off.young}`);
  const c = ringClouds(m, 5);
  let stars = 0, glow = 0, dust = 0;
  for (let i = 0; i < c.length; i += 8) { if (c[i + 5] === 0) stars++; else if (c[i + 5] === 1) glow++; else if (c[i + 5] === 3) dust++; }
  assert.ok(stars > 40 && glow > 10 && dust > 20, `${stars} star clouds, ${glow} glowing regions, ${dust} pieces of dust`);
  // The same again: nothing at random but its seeds.
  assert.deepEqual(ringClouds(m, 5), c);
});

test('adding a ring moves no star system; the studio\'s words say what changed (D917)', () => {
  const d0 = newDesign(SIX, 7), d1 = addRing(d0, 1), id = d1.nextId - 1;
  const a = galaxyCatalogue(of(d0)).stars.map((s) => [s.id, s.x, s.y, s.z]), b = galaxyCatalogue(of(d1)).stars.map((s) => [s.id, s.x, s.y, s.z]);
  assert.deepEqual(b, a);
  assert.deepEqual(galaxyDifferences(of(d0), of(d1)), ['Ring added: inner ring']);
  assert.deepEqual(galaxyDifferences(of(d1), of(setRing(d1, id, 'ringLight', 2))), ['Inner ring: Its light: as usual → bright']);
  assert.deepEqual(galaxyDifferences(of(d1), of(setRing(d1, id, 'ringWhere', 2))), ['Ring: inner ring → outer ring']);
  assert.deepEqual(galaxyDifferences(of(d1), of(removeRing(d1, id))), ['Ring taken away: inner ring']);
});
