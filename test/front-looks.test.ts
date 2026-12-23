// (D9027) Where a country's picture lies while its land is on the move: as at rest before and after, gliding between, and
// nothing jumps when moves set off, arrive or overlap, in whatever order they come and go.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Stretch, landOf, placesOf, placeNow, type Cluster, type Fate, type Place } from '../src/render-engine/front-looks.ts';
import { clusterPieces, joinBoxes, type GeoBox } from '../src/render-engine/fill-clusters.ts';

/** Parcels as boxes; those that touch are one piece, pieces near each other share a picture (as in the app). */
const landscape = (boxes: Record<number, GeoBox>) => {
  const area = (f: number) => (boxes[f][2] - boxes[f][0]) * (boxes[f][3] - boxes[f][1]);
  const touch = (a: GeoBox, b: GeoBox) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];
  const clusters = (faces: number[]): Cluster[] => {
    const pieces: Array<{ faces: number[]; box: GeoBox; area: number }> = [];
    for (const f of faces) {
      const hit = pieces.filter((p) => p.faces.some((q) => touch(boxes[q], boxes[f]))), one = { faces: [f, ...hit.flatMap((p) => p.faces)], box: hit.reduce((b, p) => joinBoxes(b, p.box), boxes[f]), area: area(f) + hit.reduce((n, p) => n + p.area, 0) };
      for (const p of hit) pieces.splice(pieces.indexOf(p), 1);
      pieces.push(one);
    }
    return clusterPieces(pieces).map((c) => ({ faces: c.members.flatMap((m) => pieces[m].faces).sort((a, b) => a - b), box: c.box, core: c.core }));
  };
  return { area, clusters };
};
const at = (places: Place[], face: number, level: Record<string, number>) => { const p = places.find((x) => x.faces.includes(face)); return p ? placeNow(p, (m) => level[m] ?? 0).at : null; };
const near = (a: GeoBox | null, b: GeoBox | null, by = 1e-9) => assert.ok(a && b && a.every((x, i) => Math.abs(x - b[i]) <= by), `${JSON.stringify(a)} is not ${JSON.stringify(b)}`);

// 1: ten wide. 2: beside it, five wide. 3: a far island.
const L = landscape({ 1: [0, 0, 10, 10], 2: [10, 0, 15, 10], 3: [60, 0, 64, 4], 4: [15, 0, 40, 10], 5: [40, 0, 50, 10] });

test('land gained: the picture glides from where it lay to where it will lie, over the land taken too', () => {
  const p = placesOf('W', [{ faces: [1], before: 'W', then: [] }, { faces: [2], before: 'M', then: [{ move: 'a', to: 'W' }] }], L.clusters, L.area);
  assert.equal(p.length, 1);
  near(at(p, 1, { a: 0 }), [0, 0, 10, 10]);
  near(at(p, 1, { a: 0.4 }), [0, 0, 12, 10]);
  near(at(p, 2, { a: 0.4 }), [0, 0, 12, 10]);
  near(at(p, 1, { a: 1 }), [0, 0, 15, 10]);
});

test('land lost: it shrinks with the land; taken whole it lies still to the last', () => {
  const part = placesOf('M', [{ faces: [1], before: 'M', then: [] }, { faces: [2], before: 'M', then: [{ move: 'a', to: 'W' }] }], L.clusters, L.area);
  near(at(part, 2, { a: 0 }), [0, 0, 15, 10]);
  near(at(part, 1, { a: 0.5 }), [0, 0, 12.5, 10]);
  near(at(part, 1, { a: 1 }), [0, 0, 10, 10]);
  const whole = placesOf('M', [{ faces: [1, 2], before: 'M', then: [{ move: 'a', to: 'W' }] }], L.clusters, L.area);
  for (const a of [0, 0.3, 0.99, 1]) near(at(whole, 1, { a }), [0, 0, 15, 10]);
});

test('a country that held nothing has its picture in its place from the first; far land has its own', () => {
  const p = placesOf('N', [{ faces: [1, 2], before: 'M', then: [{ move: 'a', to: 'N' }] }, { faces: [3], before: 'M', then: [{ move: 'a', to: 'N' }] }], L.clusters, L.area);
  for (const a of [0, 0.5, 1]) { near(at(p, 1, { a }), [0, 0, 15, 10]); near(at(p, 3, { a }), [60, 0, 64, 4]); }
});

test('land between two far parts makes one of their pictures: each starts where it was', () => {
  const p = placesOf('W', [{ faces: [1, 2], before: 'W', then: [] }, { faces: [5], before: 'W', then: [] }, { faces: [4], before: 'M', then: [{ move: 'a', to: 'W' }] }], L.clusters, L.area);
  near(at(p, 1, { a: 0 }), [0, 0, 15, 10]);
  near(at(p, 5, { a: 0 }), [40, 0, 50, 10]);
  near(at(p, 1, { a: 0.5 }), [0, 0, 32.5, 10]);
  near(at(p, 4, { a: 0.5 }), [0, 0, 32.5, 10]);
  for (const f of [1, 4, 5]) near(at(p, f, { a: 1 }), [0, 0, 50, 10]);
});

test('moves in step count as one: a country taken whole with its islands keeps its picture still', () => {
  // (Its mainland and its island are two moves: followed each by itself, the picture slid half way to the island.)
  const I = landscape({ 1: [0, 0, 10, 10], 2: [10, 0, 15, 10], 3: [-15, 0, 0, 10], 6: [16, -2, 17, 0] }), half = { main: 0.5, island: 0.5 }, done = { main: 1, island: 1 };
  const fates: Fate[] = [{ faces: [1, 2], before: 'M', then: [{ move: 'main', to: 'W' }] }, { faces: [6], before: 'M', then: [{ move: 'island', to: 'W' }] }], step = () => 'the first of May';
  const one = placesOf('M', fates, I.clusters, I.area, step), each = placesOf('M', fates, I.clusters, I.area);
  for (const a of [0, 0.5, 0.9]) for (const f of [1, 6]) near(at(one, f, { main: a, island: a }), [0, 0, 15, 10]);
  assert.ok(at(each, 1, half)![0] > 5);
  // Its new owner's picture grows evenly over all of it.
  const won = placesOf('W', [{ faces: [3], before: 'W', then: [] }, ...fates], I.clusters, I.area, step), from = at(won, 3, {})!, to = at(won, 3, done)!;
  near(from, [-15, 0, 0, 10]); near(to, [-15, 0, 15, 10]);
  near(at(won, 1, half), [-15, 0, 7.5, 10]);
});

test('over the 180th meridian, the short way', () => {
  const D = landscape({ 1: [170, 0, 178, 10], 2: [178, 0, 186, 10], 3: [-174, 0, -170, 10] });
  const p = placesOf('W', [{ faces: [1, 2], before: 'W', then: [] }, { faces: [3], before: 'M', then: [{ move: 'a', to: 'W' }] }], (f) => (f.length === 3 ? [{ faces: f, box: [-190, 0, -170, 10], core: [-190, 0, -170, 10] }] : D.clusters(f)), D.area);
  near(at(p, 1, { a: 0.5 }), [170, 0, 188, 10]);
});

test('by lot: when a move sets off or arrives among others, no picture jumps', () => {
  let seed = 7; const lot = (n: number) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return Math.floor(((seed >>> 8) / 16777216) * n); };
  let asked = 0;
  for (let run = 0; run < 400; run++) {
    // Twelve parcels in a row or two, with gaps here and there; three owners; up to five moves, some of them over others.
    const boxes: Record<number, GeoBox> = {}; let x = 0;
    for (let f = 1; f <= 12; f++) { const w = 1 + lot(6); if (!lot(5)) x += 8 + lot(30); const y = lot(3) * 4; boxes[f] = [x, y, x + w, y + 4 + lot(8)]; x += w; }
    const S = landscape(boxes), who = ['W', 'M', 'E'], held = Object.fromEntries(Object.keys(boxes).map((f) => [f, who[lot(3)]]));
    const moves = Array.from({ length: 1 + lot(4) }, (_, i) => ({ id: `m${i}`, to: who[lot(3)], faces: Object.keys(boxes).filter(() => !lot(3)).map(Number) }));
    const made = (base: Record<string, string>, of: typeof moves): Fate[] => Object.keys(boxes).map((f) => ({ faces: [Number(f)], before: base[f], then: of.filter((m) => m.faces.includes(Number(f))).map((m) => ({ move: m.id, to: m.to })) }));
    const level = Object.fromEntries(moves.map((m) => [m.id, lot(101) / 100])), first = moves[0], last = moves[moves.length - 1];
    for (const owner of who) {
      // The first of them arrives: with it done and with it no longer there, the same.
      const a = placesOf(owner, made(held, moves), S.clusters, S.area), done = { ...held }; for (const f of first.faces) done[f] = first.to;
      const b = placesOf(owner, made(done, moves.slice(1)), S.clusters, S.area);
      // The last of them sets off: not there yet, and there with nothing taken.
      const c = placesOf(owner, made(held, moves.slice(0, -1)), S.clusters, S.area);
      for (let f = 1; f <= 12; f++) {
        const now = (l: Record<string, number>) => { let v: string | null = held[f]; for (const m of moves) if (m.faces.includes(f) && l[m.id] === 1) v = m.to; return v; };
        // (Asked of land the owner is still seen to hold some of just then.)
        const p = at(a, f, { ...level, [first.id]: 1 }), q = at(b, f, level), r = at(a, f, { ...level, [last.id]: 0 }), s = at(c, f, level);
        if (now({ ...level, [first.id]: 1 }) === owner) { near(p, q, 1e-6); asked++; }
        if (now({ ...level, [last.id]: 0 }) === owner) { near(r, s, 1e-6); asked++; }
      }
    }
  }
  assert.ok(asked > 3000, String(asked));
});

test('the land as it stands: what is held whatever comes, and the parts whose moves give it or take it away', () => {
  const land = landOf('W', [
    { faces: [1], before: 'W', then: [] },
    { faces: [2], before: 'M', then: [{ move: 'a', to: 'W' }] },
    { faces: [3], before: 'M', then: [{ move: 'a', to: 'W' }, { move: 'b', to: 'E' }] },
    { faces: [4], before: 'W', then: [{ move: 'b', to: 'E' }, { move: 'c', to: 'W' }] },
    { faces: [5], before: 'M', then: [{ move: 'b', to: 'E' }, { move: 'c', to: 'W' }] },
    { faces: [6], before: 'M', then: [{ move: 'b', to: 'E' }] },
    { faces: [8, 7], before: 'M', then: [{ move: 'a', to: 'W' }] },
    { faces: [9], before: 'W', then: [{ move: 'a', to: 'W' }, { move: 'b', to: null }] },
  ]);
  assert.deepEqual(land.rest, [1]);
  assert.deepEqual(land.parts, [
    { faces: [2, 7, 8], has: false, moves: [{ move: 'a', gives: true }] },
    { faces: [3], has: false, moves: [{ move: 'a', gives: true }, { move: 'b', gives: false }] },
    { faces: [4], has: true, moves: [{ move: 'b', gives: false }, { move: 'c', gives: true }] },
    // (Taken from one by another: nothing of W's.)
    { faces: [5], has: false, moves: [{ move: 'c', gives: true }] },
    { faces: [9], has: true, moves: [{ move: 'b', gives: false }] },
  ]);
});

test('all the land a country may hold: also what it takes beneath a move that takes it further', () => {
  // (Left out, its outline ended where the land beneath began: a black block in the film of a quick move over a longer one.)
  const fates: Fate[] = [{ faces: [1], before: 'W', then: [] }, { faces: [2], before: 'M', then: [{ move: 'long', to: 'W' }] }, { faces: [4], before: 'M', then: [{ move: 'long', to: 'W' }, { move: 'quick', to: 'E' }] }, { faces: [5], before: 'E', then: [] }];
  const s = new Stretch(fates, { clusters: L.clusters, area: L.area });
  assert.deepEqual(s.facesOf('W'), [1, 2, 4]);
  assert.deepEqual(s.facesOf('M'), [2, 4]);
  assert.deepEqual(s.facesOf('E'), [4, 5]);
  assert.deepEqual([...s.owners].sort(), ['E', 'M', 'W']);
  assert.deepEqual(s.landOf('W').parts.map((x) => [x.has, x.faces, x.moves.map((q) => [q.move, q.gives])]), [[false, [2], [['long', true]]], [false, [4], [['long', true], ['quick', false]]]]);
});
