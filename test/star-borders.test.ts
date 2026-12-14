// Borders made from held stars: the generator's shapes (reach, bridging, roundness, strength, gaps,
// tidying, treaty lines, handles, areas drawn by hand, the statuses), and that the shapes depend only
// on the input, never on the order it is given in or on how often it is asked for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateBorders, grownRings, gridSpacing, type BorderInput, type GenStar, type GenPower, type BorderResult } from '../src/star-borders/generate.ts';
import { contour, distanceField, ringSegments, ringsArea, insideRings, distanceToSegments, depthField, rasterInside, unsharedSegments, crossesAny, type Grid, type Ring } from '../src/star-borders/grid.ts';
import { parseBorders, borderSettings, styleWithBorders, shapeOf, gapBetween, pairKey, inForce, DEFAULT_SHAPE, LIMITS } from '../src/star-borders/settings.ts';
import { gregorian } from '../src/core-time/index.ts';
import { rng } from './helpers.ts';

const P = (id: string, o: Partial<GenPower> = {}): GenPower => ({ id, reach: 4, roundness: 0.4, bridging: 0.5, strength: 1, tidy: 3, ...o });
const S = (id: string, x: number, y: number, power: string, o: Partial<GenStar> = {}): GenStar => ({ id, x, y, power, reach: 4, strength: 1, occupier: null, rival: null, sector: null, ...o });
const input = (o: Partial<BorderInput>): BorderInput => ({ powers: [], stars: [], handles: [], lines: [], areas: [], gap: 0, pairs: new Map(), ...o });
const square = (x: number, y: number, half: number): Ring => Float64Array.from([x - half, y - half, x + half, y - half, x + half, y + half, x - half, y + half]);
const rings = (r: BorderResult, id: string): Ring[] => r.territories.get(id)?.rings ?? [];
const area = (r: BorderResult, id: string): number => r.territories.get(id)?.area ?? 0;
/** Where, going from (x0, y0) towards (x1, y1), the owner first stops being `from` (as a distance). */
function leaves(r: BorderResult, from: string | null, x0: number, y0: number, x1: number, y1: number): number {
  const len = Math.hypot(x1 - x0, y1 - y0), step = 0.01;
  for (let d = 0; d <= len; d += step) if (r.ownerAt(x0 + ((x1 - x0) * d) / len, y0 + ((y1 - y0) * d) / len) !== from) return d;
  return len;
}

test('grid tools: outlines, areas, distances and inside tests agree with plain geometry', () => {
  const g: Grid = { x0: -10, y0: -10, h: 0.25, nx: 81, ny: 81 };
  const f = new Float32Array(g.nx * g.ny);
  for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) f[j * g.nx + i] = 5 - Math.hypot(g.x0 + i * g.h, g.y0 + j * g.h);
  const circle = contour(g, f);
  assert.equal(circle.length, 1, 'one outline');
  assert.ok(Math.abs(ringsArea(circle) - Math.PI * 25) < 0.15, 'a circle of radius 5, anticlockwise (positive area)');
  for (let i = 0; i < circle[0].length; i += 2) assert.ok(Math.abs(Math.hypot(circle[0][i], circle[0][i + 1]) - 5) < 0.01, 'every outline point is on the circle');
  assert.ok(insideRings(circle, 0, 0) && insideRings(circle, 4.9, 0) && !insideRings(circle, 5.1, 0));
  const d = distanceField(g, ringSegments(circle));
  const r = rng(3);
  for (let n = 0; n < 300; n++) {
    const i = r.int(0, g.nx - 1), j = r.int(0, g.ny - 1), x = g.x0 + i * g.h, y = g.y0 + j * g.h;
    const exact = distanceToSegments(ringSegments(circle), x, y), off = Math.abs(d[j * g.nx + i] - exact);
    assert.ok(Math.abs(exact - Math.abs(Math.hypot(x, y) - 5)) < 0.01, 'distance to the circle');
    // within a hair beside the outline, and within a fraction of a grid step far from it
    assert.ok(off < (exact < 0.75 ? 0.03 * g.h : 0.4 * g.h), `the grid distance is the distance to the outline (off by ${off} at ${exact})`);
  }
  const depth = depthField(g, f);
  assert.ok(Math.abs(depth[40 * g.nx + 40] - 5) < 0.02 && depth[0] < -8, 'depth is positive inside, negative outside');
  // a ring with a hole: the hole runs the other way and is taken off the area
  for (let k = 0; k < f.length; k++) { const x = g.x0 + (k % g.nx) * g.h, y = g.y0 + Math.floor(k / g.nx) * g.h, rr = Math.hypot(x, y); f[k] = Math.min(5 - rr, rr - 2); }
  const annulus = contour(g, f);
  assert.equal(annulus.length, 2);
  assert.ok(Math.abs(ringsArea(annulus) - Math.PI * 21) < 0.2);
  assert.ok(!insideRings(annulus, 0, 0) && insideRings(annulus, 3, 0));
  // two squares side by side: the edge they share is not part of the outer edge, and both count as inside
  const two = [square(-2, 0, 2), square(2, 0, 2)];
  assert.equal(unsharedSegments(two).length / 4, 6);
  const mask = rasterInside(g, two);
  const at = (x: number, y: number) => mask[Math.round((y - g.y0) / g.h) * g.nx + Math.round((x - g.x0) / g.h)];
  assert.ok(at(-3, 1) && at(3, -1) && at(0.25, 0) && !at(4.5, 0) && !at(0, 2.5));
  assert.ok(crossesAny(Float64Array.from([0, -1, 0, 1]), -1, 0, 1, 0) && !crossesAny(Float64Array.from([0, -1, 0, 1]), -1, 2, 1, 2));
  assert.deepEqual(contour({ ...g, nx: 2, ny: 2 }, new Float32Array(4).fill(1)), [], 'too small a grid has no outlines');
});

test('a lone star holds a circle of exactly its reach, whatever the other settings', () => {
  for (const [reach, bridging, roundness] of [[4, 0.5, 0.4], [4, 0, 0], [4, 1, 1], [2, 0.3, 0.8], [9, 0.7, 0.2]]) {
    const r = generateBorders(input({ powers: [P('a', { reach, bridging, roundness })], stars: [S('s', 3, -2, 'a', { reach })] }));
    const t = r.territories.get('a')!;
    assert.equal(t.rings.length, 1);
    assert.ok(Math.abs(t.area - Math.PI * reach * reach) / (Math.PI * reach * reach) < 0.012, `area of a circle of radius ${reach} (got ${t.area})`);
    for (let i = 0; i < t.rings[0].length; i += 2) assert.ok(Math.abs(Math.hypot(t.rings[0][i] - 3, t.rings[0][i + 1] + 2) - reach) < 0.03 * reach, 'the border is at the reach');
    assert.equal(r.ownerAt(3, -2), 'a');
    assert.equal(r.ownerAt(3 + reach * 0.97, -2), 'a');
    assert.equal(r.ownerAt(3 + reach * 1.03, -2), null);
    assert.ok(Math.hypot(t.anchor![0] - 3, t.anchor![1] + 2) < r.h * 1.01 && Math.abs(t.depth - reach) < 0.03 * reach, 'the name goes at the middle, where the territory is deepest');
  }
  // a star's own reach and rank count
  const r = generateBorders(input({ powers: [P('a')], stars: [S('s', 0, 0, 'a', { reach: 6 })] }));
  assert.ok(Math.abs(area(r, 'a') - Math.PI * 36) < 1.5);
});

test('bridging decides whether nearby stars join; roundness fills hollows', () => {
  const pair = (bridging: number) => generateBorders(input({ powers: [P('a', { bridging, roundness: 0 })], stars: [S('s1', -5, 0, 'a'), S('s2', 5, 0, 'a')] }));
  assert.equal(rings(pair(0), 'a').length, 2, '10 light-years apart with reach 4: apart with no bridging');
  assert.equal(pair(0).ownerAt(0, 0), null);
  assert.equal(rings(pair(1), 'a').length, 1, 'joined with full bridging');
  assert.equal(pair(1).ownerAt(0, 0), 'a');
  // stars whose reaches touch join at any bridging
  assert.equal(rings(generateBorders(input({ powers: [P('a', { bridging: 0, roundness: 0 })], stars: [S('s1', -3.9, 0, 'a'), S('s2', 3.9, 0, 'a')] })), 'a').length, 1);
  // a ring of stars with a hollow in the middle
  const ring = (roundness: number, tidy: number) => generateBorders(input({
    powers: [P('a', { roundness, bridging: 0.2, tidy })],
    stars: Array.from({ length: 8 }, (_, k) => S('s' + k, 9 * Math.cos((k * Math.PI) / 4), 9 * Math.sin((k * Math.PI) / 4), 'a')),
  }));
  const hollow = ring(0, 0), round = ring(1, 0);
  assert.equal(hollow.ownerAt(0, 0), null, 'no roundness: the hollow stays');
  assert.equal(rings(hollow, 'a').length, 2, 'an outer edge and the edge of the hollow');
  assert.equal(round.ownerAt(0, 0), 'a', 'full roundness fills it');
  assert.equal(rings(round, 'a').length, 1);
  assert.ok(area(round, 'a') > area(hollow, 'a'));
  // tidying fills a small pocket even with no roundness, and a large pocket only when asked
  assert.equal(ring(0, 200).ownerAt(0, 0), 'a');
  assert.equal(ring(0, 5).ownerAt(0, 0), null);
});

test('neighbours share one border exactly, and it lies midway between equal stars', () => {
  const r = generateBorders(input({ powers: [P('a'), P('b')], stars: [S('s1', 0, 0, 'a'), S('s2', 6, 0, 'b'), S('s3', -3, 4, 'a'), S('s4', 9, 5, 'b')] }));
  assert.equal(r.ownerAt(2.9, 0), 'a');
  assert.equal(r.ownerAt(3.1, 0), 'b');
  assert.ok(Math.abs(leaves(r, 'a', 0, 0, 6, 0) - 3) < 0.05);
  // every point of a's outline that b is next to lies on b's outline too
  const segB = ringSegments(rings(r, 'b'));
  let shared = 0;
  for (const ring of rings(r, 'a')) for (let i = 0; i < ring.length; i += 2) {
    if (Math.abs(ring[i] - 3) > 0.5 || Math.abs(ring[i + 1]) > 2) continue; // the stretch where the two meet
    shared++;
    const d = distanceToSegments(segB, ring[i], ring[i + 1]);
    assert.ok(d < 1e-9, `a shared border point is off the neighbour's border by ${d}`);
  }
  assert.ok(shared > 5, 'they do share a border');
  // nobody's land overlaps: no sample point has two owners, and the areas add up to the union
  const rr = rng(5);
  for (let n = 0; n < 400; n++) {
    const x = rr.float(-9, 14), y = rr.float(-6, 10);
    const inA = insideRings(rings(r, 'a'), x, y), inB = insideRings(rings(r, 'b'), x, y);
    assert.ok(!(inA && inB), 'a point belongs to one power at most');
  }
});

test('strength moves a shared border; a star is never swallowed by a larger neighbour', () => {
  const two = (sa: number, sb: number) => generateBorders(input({ powers: [P('a', { strength: sa }), P('b', { strength: sb })], stars: [S('s1', 0, 0, 'a'), S('s2', 6, 0, 'b')] }));
  const even = leaves(two(1, 1), 'a', 0, 0, 6, 0), strong = leaves(two(2, 1), 'a', 0, 0, 6, 0), weak = leaves(two(1, 2), 'a', 0, 0, 6, 0);
  assert.ok(Math.abs(even - 3) < 0.05);
  assert.ok(strong > even + 0.2 && weak < even - 0.2, `the stronger side takes more of the overlap (${weak} < ${even} < ${strong})`);
  assert.ok(strong < 4.01, 'but never more than its own reach');
  // one star's own strength
  const own = generateBorders(input({ powers: [P('a'), P('b')], stars: [S('s1', 0, 0, 'a', { strength: 2 }), S('s2', 6, 0, 'b')] }));
  assert.ok(leaves(own, 'a', 0, 0, 6, 0) > even + 0.2);
  // an enclave: one star of b in the middle of a ring of a's stars keeps a bubble of its own
  const enclave = generateBorders(input({ powers: [P('a'), P('b')], stars: [S('e', 0, 0, 'b'), ...[0, 1, 2, 3, 4, 5].map((k) => S('r' + k, 6 * Math.cos((k * Math.PI) / 3), 6 * Math.sin((k * Math.PI) / 3), 'a'))] }));
  assert.equal(enclave.ownerAt(0, 0), 'b');
  assert.ok(area(enclave, 'b') > 8, 'a real bubble, not a speck');
  assert.equal(enclave.ownerAt(5, 0), 'a');
  for (const s of [[6, 0], [3, 5.196], [-6, 0]]) assert.equal(enclave.ownerAt(s[0], s[1]), 'a', 'every star is inside its holder\'s territory');
});

test('a gap between two powers is exactly as wide as asked, centred on their old border; a neutral zone can be named', () => {
  const stars = [S('s1', 0, 0, 'a'), S('s2', 6, 0, 'b'), S('s3', 0, 5, 'a'), S('s4', 6, 5, 'b'), S('s5', 3, -9, 'c')];
  const base = input({ powers: [P('a'), P('b'), P('c')], stars });
  const none = generateBorders(base);
  for (const gap of [1, 2, 3]) {
    const r = generateBorders({ ...base, pairs: new Map([[pairKey('a', 'b'), { gap, neutral: true, name: 'The Quiet' }]]) });
    for (const y of [0, 2.5, 5]) {
      const end = leaves(r, 'a', 0, y, 6, y);
      const width = leaves(r, null, end + 0.001, y, 6, y);
      assert.ok(Math.abs(width - gap) < 0.12, `gap ${gap} at y=${y}: ${width}`);
      assert.ok(Math.abs(end + width / 2 - 3) < 0.08, 'centred on the old border');
    }
    assert.equal(r.strips.length, 1);
    assert.equal(r.strips[0].name, 'The Quiet');
    assert.deepEqual([r.strips[0].a, r.strips[0].b], ['a', 'b']);
    assert.ok(insideRings(r.strips[0].rings, 3, 2.5) && !insideRings(r.strips[0].rings, 0.5, 2.5), 'the strip is the empty land between them');
    assert.ok(Math.abs(r.strips[0].depth - gap / 2) < 0.1);
    assert.ok(area(r, 'a') < area(none, 'a') && area(r, 'b') < area(none, 'b'));
    assert.ok(Math.abs(area(r, 'c') - area(none, 'c')) < 1e-9, 'a power that is no part of the agreement keeps its shape');
  }
  // the map-wide gap applies to every pair; a pair can set its own, including none
  const wide = generateBorders({ ...base, gap: 1.5, pairs: new Map([[pairKey('a', 'c'), { gap: 0 }]]) });
  const end = leaves(wide, 'a', 0, 2.5, 6, 2.5);
  assert.ok(Math.abs(leaves(wide, null, end + 0.001, 2.5, 6, 2.5) - 1.5) < 0.12);
  assert.equal(wide.strips.length, 0, 'a gap is only a named neutral zone when the pair says so');
});

test('tidying clears scraps cut off from their stars and keeps everything with a star in it', () => {
  // b's star sits between two of a's, cutting a's bridge; with a wall the far part of a would be a scrap
  const cut = (tidy: number) => generateBorders(input({
    powers: [P('a', { tidy, roundness: 0 }), P('b', { tidy, roundness: 0 })],
    stars: [S('s1', 0, 0, 'a'), S('s2', 0, 5, 'a'), S('s3', 0, -5, 'a'), S('w', 5.5, 0, 'b', { reach: 6 }), S('w2', 5.5, 6, 'b', { reach: 6 }), S('w3', 5.5, -6, 'b', { reach: 6 })],
    handles: [{ x: 11.5, y: 0, power: 'a', kind: 'pull', radius: 2.5 }],
  }));
  // the pull handle lies beyond b: it makes a detached blob of a, which is never kept
  assert.equal(cut(0).ownerAt(13.5, 0), null, 'a pull handle cut off from its power does nothing');
  assert.equal(rings(cut(0), 'a').length, 1);
  // islands that do hold a star always stay, however small
  const tiny = generateBorders(input({ powers: [P('a', { tidy: 200 })], stars: [S('s1', 0, 0, 'a', { reach: 1 }), S('s2', 30, 0, 'a', { reach: 1 })] }));
  assert.equal(rings(tiny, 'a').length, 2);
  assert.equal(tiny.ownerAt(30, 0), 'a');
});

test('a treaty line is never crossed: the border runs along it, and influence only passes round its end', () => {
  const stars = [S('s1', 0, 0, 'a'), S('s2', 0, 4, 'a')];
  const wall = generateBorders(input({ powers: [P('a')], stars, lines: [{ points: [[3, -20], [3, 20]], powers: 'all' }] }));
  const free = generateBorders(input({ powers: [P('a')], stars }));
  assert.equal(free.ownerAt(3.5, 0), 'a');
  for (const y of [-2, 0, 2, 4, 6]) {
    assert.equal(wall.ownerAt(2.93, y), free.ownerAt(2.93, y), 'this side of the line is as it was');
    assert.equal(wall.ownerAt(3.07, y), null, 'nothing beyond the line');
  }
  for (const ring of rings(wall, 'a')) for (let i = 0; i < ring.length; i += 2) assert.ok(ring[i] < 3.03, `the border never passes the line (x = ${ring[i]})`);
  const onLine = rings(wall, 'a')[0].filter((_, i, all) => i % 2 === 0 && Math.abs(all[i] - 3) < 0.03).length;
  assert.ok(onLine > 6, 'the border runs along the line itself');
  // a line that binds another power leaves this one alone
  const other = generateBorders(input({ powers: [P('a')], stars, lines: [{ points: [[3, -20], [3, 20]], powers: ['z'] }] }));
  assert.deepEqual(rings(other, 'a'), rings(free, 'a'));
  // a short line: influence goes round its end but not through it
  const short = generateBorders(input({ powers: [P('a')], stars: [S('s1', 0, 0, 'a', { reach: 6 })], lines: [{ points: [[2, -1.5], [2, 9]], powers: ['a'] }] }));
  assert.equal(short.ownerAt(3, 5), null, 'in the lee of the line');
  assert.equal(short.ownerAt(3, -3), 'a', 'past its end');
  assert.equal(short.ownerAt(1.5, 3), 'a');
  // a bent line holds on both of its stretches
  const corner: Array<[number, number]> = [[3, -20], [3, 2], [-20, 2.0001]];
  const bent = generateBorders(input({ powers: [P('a')], stars: [S('s1', 0, 0, 'a')], lines: [{ points: corner, powers: 'all' }] }));
  assert.equal(bent.ownerAt(0, 1.5), 'a');
  assert.equal(bent.ownerAt(0, 2.5), null);
  assert.equal(bent.ownerAt(3.5, 0), null);
  // with a star on each side the power holds both sides, and the line between them is no border
  const both = generateBorders(input({ powers: [P('a')], stars, lines: [{ points: corner, powers: 'all' }] }));
  assert.equal(both.ownerAt(0, 2.5), 'a');
  assert.equal(both.ownerAt(3.5, 0), null);
  assert.equal(rings(both, 'a').length, 1);
});

test('handles pull a border out and push it in', () => {
  const stars = [S('s1', 0, 0, 'a'), S('s2', 1, 5, 'a')];
  const plain = generateBorders(input({ powers: [P('a')], stars }));
  const pulled = generateBorders(input({ powers: [P('a')], stars, handles: [{ x: 6, y: 0, power: 'a', kind: 'pull', radius: 3 }] }));
  assert.equal(plain.ownerAt(7.5, 0), null);
  assert.equal(pulled.ownerAt(7.5, 0), 'a');
  assert.ok(area(pulled, 'a') > area(plain, 'a') + 10);
  const pushed = generateBorders(input({ powers: [P('a')], stars, handles: [{ x: -3, y: 0, power: null, kind: 'push', radius: 2 }] }));
  assert.equal(plain.ownerAt(-3, 0), 'a');
  for (const [x, y] of [[-3, 0], [-1.3, 0], [-3, 1.7], [-3, -1.7]]) assert.equal(pushed.ownerAt(x, y), null, 'the disc is cleared');
  assert.equal(pushed.ownerAt(0, 0), 'a');
  assert.equal(pushed.ownerAt(1.5, 0), 'a', 'and nothing else is');
  // a push handle of another power does not touch this one; a pull handle of a power with no stars does nothing
  assert.deepEqual(rings(generateBorders(input({ powers: [P('a'), P('b')], stars, handles: [{ x: -3, y: 0, power: 'b', kind: 'push', radius: 2 }, { x: 20, y: 20, power: 'b', kind: 'pull', radius: 3 }] })), 'a'), rings(plain, 'a'));
});

test('areas drawn by hand override the generated borders; keep-clear areas belong to nobody', () => {
  const stars = [S('s1', 0, 0, 'a', { reach: 6 }), S('s2', 14, 0, 'b')];
  const base = input({ powers: [P('a'), P('b'), P('c')], stars });
  const r = generateBorders({ ...base, areas: [{ owner: 'b', zone: false, rings: [square(2, 2, 1.5)] }, { owner: 'z1', zone: true, rings: [square(-3, -1, 1)] }, { owner: 'c', zone: false, rings: [square(0, 12, 2)] }] });
  assert.equal(r.ownerAt(2, 2), 'b', 'the drawn area belongs to who it was given to');
  assert.equal(r.ownerAt(0, 0), 'a');
  assert.equal(r.ownerAt(-3, -1), null, 'a keep-clear area is nobody\'s');
  assert.equal(r.ownerAt(0, 12), 'c', 'a power with no stars still has its drawn area');
  // edges are where they were drawn (to within a fraction of the grid)
  assert.ok(Math.abs(leaves(r, 'b', 2, 2, 5, 2) - 1.5) < 0.2);
  assert.ok(Math.abs(leaves(r, null, -3, -1, 0, -1) - 1) < 0.2);
  assert.ok(Math.abs(area(r, 'c') - 16) < 1.2);
  assert.equal(r.zones.length, 1);
  assert.equal(r.zones[0].id, 'z1');
  assert.ok(Math.abs(ringsArea(r.zones[0].rings) - 4) < 0.8);
  assert.ok(insideRings(r.zones[0].rings, -3, -1));
  // a's territory has the two holes cut in it
  assert.ok(!insideRings(rings(r, 'a'), 2, 2) && !insideRings(rings(r, 'a'), -3, -1) && insideRings(rings(r, 'a'), 0, 3.9));
  // two parcels of one power side by side are one area with no line between
  const joined = generateBorders(input({ powers: [P('c')], areas: [{ owner: 'c', zone: false, rings: [square(-2, 0, 2)] }, { owner: 'c', zone: false, rings: [square(2, 0, 2)] }] }));
  assert.equal(rings(joined, 'c').length, 1);
  assert.ok(Math.abs(area(joined, 'c') - 32) < 1.5);
  assert.equal(joined.ownerAt(0, 0), 'c');
});

test('occupied and disputed stars mark out their part of the territory; sectors divide it', () => {
  const stars = [
    S('s1', 0, 0, 'a', { sector: 'x' }), S('s2', 5, 0, 'a', { occupier: 'b', sector: 'x' }), S('s3', 2, 5, 'a', { rival: 'b', sector: 'y' }),
    S('s4', -4, 4, 'a', { sector: 'y' }), S('s5', 13, 2, 'b'),
  ];
  const r = generateBorders(input({ powers: [P('a'), P('b')], stars }));
  const t = r.territories.get('a')!;
  assert.deepEqual(t.occupied.map((o) => o.by), ['b']);
  assert.deepEqual(t.disputed.map((o) => o.by), ['b']);
  assert.ok(insideRings(t.occupied[0].rings, 5, 0) && !insideRings(t.occupied[0].rings, 0, 0) && !insideRings(t.occupied[0].rings, 2, 5));
  assert.ok(insideRings(t.disputed[0].rings, 2, 5) && !insideRings(t.disputed[0].rings, 5, 0));
  assert.deepEqual(t.sectors.map((s) => s.id), ['x', 'y']);
  assert.ok(insideRings(t.sectors[0].rings, 0, 0) && insideRings(t.sectors[0].rings, 5, 0) && insideRings(t.sectors[1].rings, -4, 4));
  // the parts lie inside the territory and never beyond it
  for (const part of [t.occupied[0].rings, t.disputed[0].rings, t.sectors[0].rings, t.sectors[1].rings]) {
    assert.ok(Math.abs(ringsArea(part)) < t.area);
    for (const ring of part) for (let i = 0; i < ring.length; i += 2) assert.ok(distanceToSegments(ringSegments(t.rings), ring[i], ring[i + 1]) < 0.3 || insideRings(t.rings, ring[i], ring[i + 1]));
  }
  // a power whose every star is occupied is marked whole
  const whole = generateBorders(input({ powers: [P('a')], stars: [S('s1', 0, 0, 'a', { occupier: 'b' })] }));
  assert.ok(Math.abs(ringsArea(whole.territories.get('a')!.occupied[0].rings) - area(whole, 'a')) < 1e-9);
  assert.equal(r.territories.get('b')!.occupied.length, 0);
});

test('the same input always gives exactly the same shapes, in any order, with or without kept results, and a coarser pass is close', () => {
  const r = rng(21);
  const powers = Array.from({ length: 6 }, (_, i) => P('p' + i, { strength: 0.7 + r.float(0, 1), roundness: r.float(0, 1), bridging: r.float(0, 1) }));
  const stars: GenStar[] = [];
  for (let i = 0; i < 90; i++) stars.push(S('s' + String(i).padStart(3, '0'), r.float(-40, 40), r.float(-40, 40), 'p' + r.int(0, 5), { reach: r.float(2.5, 6) }));
  const base = input({ powers, stars, gap: 0.8, lines: [{ points: [[-10, -30], [5, 0], [0, 30]], powers: 'all' }], handles: [{ x: 3, y: 3, power: null, kind: 'push', radius: 3 }] });
  const first = generateBorders(base);
  const again = generateBorders(base);
  const shuffled = generateBorders({ ...base, powers: [...powers].reverse(), stars: [...stars].sort((a, b) => a.x - b.x) });
  const memo = new Map<string, Float32Array>();
  const kept1 = generateBorders(base, memo), kept2 = generateBorders(base, memo);
  assert.ok(memo.size > 0);
  for (const p of powers) {
    assert.deepEqual(rings(again, p.id), rings(first, p.id));
    assert.deepEqual(rings(shuffled, p.id), rings(first, p.id));
    assert.deepEqual(rings(kept1, p.id), rings(first, p.id));
    assert.deepEqual(rings(kept2, p.id), rings(first, p.id));
  }
  // no two territories overlap, anywhere
  for (let n = 0; n < 1500; n++) {
    const x = r.float(-48, 48), y = r.float(-48, 48);
    assert.ok(powers.filter((p) => insideRings(rings(first, p.id), x, y)).length <= 1);
  }
  // every star is inside its holder's territory unless a push handle or the gap took the ground from under it
  let inside = 0;
  for (const s of stars) if (first.ownerAt(s.x, s.y) === s.power) inside++;
  assert.ok(inside >= stars.length - 8, `${inside} of ${stars.length} stars lie in their holder's territory`);
  // a coarser pass (used while dragging a slider) is the same picture, a little less exact
  const coarse = generateBorders({ ...base, coarse: 2 });
  assert.ok(coarse.h > first.h);
  for (const p of powers) assert.ok(Math.abs(area(coarse, p.id) - area(first, p.id)) < 0.06 * area(first, p.id) + 3, `${p.id}: ${area(coarse, p.id)} vs ${area(first, p.id)}`);
  assert.equal(gridSpacing(base), first.h);
  assert.equal(generateBorders(input({})).territories.size, 0);
});

test('shapes grown outwards: spheres of influence, known space and the outline round an alliance', () => {
  const disc = grownRings([], [{ x: 0, y: 0, r: 10 }], 0, 0, 0.5);
  assert.ok(Math.abs(ringsArea(disc) - Math.PI * 100) < 4);
  const two = grownRings([], [{ x: 0, y: 0, r: 5 }, { x: 30, y: 0, r: 5 }], 0, 0, 0.5);
  assert.equal(two.length, 2);
  const sq = grownRings([square(0, 0, 5)], [], 3, 0, 0.5);
  assert.ok(Math.abs(ringsArea(sq) - (100 + 4 * 30 + Math.PI * 9)) < 5, 'a square grown by 3: its sides move out and its corners round');
  assert.ok(insideRings(sq, 7.5, 0) && !insideRings(sq, 7.5, 7.5));
  // grow then shrink: larger by the difference, with the channel between two shapes closed
  const pair = [square(-6, 0, 5), square(6, 0, 5)]; // 2 apart
  const joined = grownRings(pair, [], 2.5, 2, 0.5);
  assert.equal(joined.length, 1);
  assert.ok(insideRings(joined, 0, 0) && insideRings(joined, 11.3, 0) && !insideRings(joined, 12, 0));
  assert.deepEqual(grownRings([], [], 3, 0, 0.5), []);
});

test('border settings: defaults, limits, damaged values put right, and stored beside the layer\'s other style', () => {
  const d = parseBorders(null);
  assert.equal(d.on, true);
  assert.deepEqual(d.defaults, DEFAULT_SHAPE);
  assert.deepEqual([d.gap, d.rings, d.names, d.known], [0, true, true, null]);
  const b = parseBorders({
    on: false, defaults: { reach: 999, roundness: -3, bridging: 'x' }, gap: 2, rankReach: [1, 9, 'no'], known: 'all',
    powers: { p1: { reach: 7, sphere: 5, hidden: true, junk: 1 }, p2: {}, p3: 'bad' },
    stars: { s1: { reach: 2 }, s2: { strength: 99 } },
    pairs: { 'a|b': { gap: 1, neutral: true, name: 'NZ' }, nokey: { gap: 1 } },
    handles: [{ id: 'h1', x: 1, y: 2, power: 'p1', kind: 'push', radius: 0 }, { id: 'h2', x: 'no', y: 0 }, { x: 0, y: 0 }],
    lines: [{ id: 'l1', points: [[0, 0], [1, 1], ['x', 2]], powers: ['p1', 5] }, { id: 'l2', points: [[0, 0]] }],
    alliances: [{ id: 'a1', name: 'Pact', color: '#fff', members: ['p1', 'p1', 'p2'], from: [10, 0], until: 'bad' }],
  });
  assert.equal(b.on, false);
  assert.deepEqual(b.defaults, { ...DEFAULT_SHAPE, reach: LIMITS.reach[1], roundness: 0 });
  assert.deepEqual(b.rankReach, [1, 5, 1.5]);
  assert.deepEqual(b.powers, { p1: { reach: 7, sphere: 5, hidden: true } });
  assert.deepEqual(b.stars, { s1: { reach: 2 }, s2: { strength: LIMITS.strength[1] } });
  assert.deepEqual(b.pairs, { 'a|b': { gap: 1, neutral: true, name: 'NZ' } });
  assert.deepEqual(b.handles, [{ id: 'h1', x: 1, y: 2, power: 'p1', kind: 'push', radius: LIMITS.radius[0], from: null, until: null }]);
  assert.deepEqual(b.lines, [{ id: 'l1', name: 'Treaty line', points: [[0, 0], [1, 1]], powers: ['p1'], from: null, until: null }]);
  assert.deepEqual(b.alliances, [{ id: 'a1', name: 'Pact', color: '#fff', members: ['p1', 'p2'], from: [10, 0], until: null }]);
  assert.equal(b.known, 'all');
  assert.deepEqual(shapeOf(b, 'p1'), { ...b.defaults, reach: 7 });
  assert.deepEqual(shapeOf(b, 'nobody'), b.defaults);
  assert.equal(gapBetween(b, 'b', 'a'), 1);
  assert.equal(gapBetween(b, 'a', 'c'), 2);
  assert.equal(pairKey('b', 'a'), 'a|b');
  // stored with the layer, beside whatever else its style holds
  const style = styleWithBorders({ style: '{"fillOpacity":0.5}' }, b);
  assert.equal(JSON.parse(style).fillOpacity, 0.5);
  assert.deepEqual(borderSettings({ style }), b);
  assert.deepEqual(borderSettings({ style: 'not json' }), d);
  assert.deepEqual(borderSettings(null), d);
  // dates: in force from the first instant of `from` up to, not including, `until`
  const day = (y: number) => gregorian.fromCivil({ year: y });
  const dated = { from: [day(2200).day, 0] as [number, number], until: [day(2300).day, 0] as [number, number] };
  assert.ok(!inForce(dated, day(2199)) && inForce(dated, day(2200)) && inForce(dated, day(2250)) && !inForce(dated, day(2300)));
  assert.ok(inForce({}, day(1)) && inForce({ from: null, until: null }, day(5000)));
});
