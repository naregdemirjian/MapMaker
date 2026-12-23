// Fronts that follow the land (D136): arrival times worked out through the land of a change, and the land
// reached at any moment traced as closed lines.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildFrontField, frontRings, frontLines, reachedAt, bandBounds, bandBoxes, type FrontField, type Rings } from '../src/render-engine/front-field.ts';

const box = (x0: number, y0: number, x1: number, y1: number): Array<[number, number]> => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
// A U: arms 0-4 and 12-16 degrees east from 10 S to 10 N, joined along the bottom (10 S to 6 S).
const U: Array<[number, number]> = [[0, 10], [0, -10], [16, -10], [16, 10], [12, 10], [12, -6], [4, -6], [4, 10]];
const timeAt = (f: FrontField, lon: number, lat: number) => {
  const i = Math.floor((lon - f.west) / f.dlon), j = Math.floor((f.north - lat) / f.dlat);
  return f.at[j * f.nx + i];
};
/** Whether a place lies in the land reached (the closed lines filled by the even-odd rule). */
const inRings = (rings: Rings, x: number, y: number) => {
  let odd = false;
  for (const r of rings) for (let a = 0, b = r.length - 1; a < r.length; b = a++) {
    const [x0, y0] = r[b], [x1, y1] = r[a];
    if ((y0 > y) !== (y1 > y) && x < x0 + ((y - y0) * (x1 - x0)) / (y1 - y0)) odd = !odd;
  }
  return odd;
};

test('a front from the tip of one arm of a U goes down it, along the bottom and up the other, never across the gap', () => {
  const f = buildFrontField([U], { kind: 'lines', lonlat: [0, 10, 4, 10] }, { roughness: 0, seed: 1 })!;
  assert.ok(f);
  // Along the way: ever later.
  const path: Array<[number, number]> = [[2, 9], [2, 0], [2, -8], [8, -8], [14, -8], [14, 0], [14, 9]];
  const times = path.map(([x, y]) => timeAt(f, x, y));
  for (let i = 1; i < times.length; i++) assert.ok(times[i] > times[i - 1], `later along the U (${times.map((t) => t.toFixed(3)).join(', ')})`);
  // The far arm's tip last; the near arm's tip first.
  assert.ok(times[0] < 0.05 && times[times.length - 1] > 0.95, `from the start to the end (${times[0]}, ${times[times.length - 1]})`);
  // The way through the land, round the inside corners: 16 degrees down, 8 along, 16.5 up to the far corner;
  // half of it reached at about the bottom's middle.
  assert.ok(Math.abs(timeAt(f, 8, -8) - 0.5) < 0.06, `half way at the bottom's middle (${timeAt(f, 8, -8)})`);
  assert.ok(Math.abs(f.travel - 40.5) < 2, `about 40.5 degrees of travel (${f.travel})`);
});

test('a front from a straight border reaches each place when the border\'s distance from it says', () => {
  const f = buildFrontField([box(0, 0, 10, 10)], { kind: 'lines', lonlat: [0, 0, 0, 10] }, { roughness: 0, seed: 1 })!;
  for (const x of [1, 3, 5, 7, 9]) for (const y of [1, 5, 9]) {
    const want = (x * Math.cos((y * Math.PI) / 180)) / f.travel;
    assert.ok(Math.abs(timeAt(f, x, y) - want) < 0.04, `(${x}, ${y}): ${timeAt(f, x, y).toFixed(3)} against ${want.toFixed(3)}`);
  }
});

test('the land reached at a moment: closed lines round it, holding what is reached and not what is not; at the end all of it', () => {
  const f = buildFrontField([U], { kind: 'lines', lonlat: [0, 10, 4, 10] }, { roughness: 0, seed: 1 })!;
  const half = frontRings(f, 0.5);
  assert.ok(half.length >= 1);
  for (const r of half) { assert.deepEqual(r[0], r[r.length - 1], 'closed'); let a = 0; for (let i = 0; i + 1 < r.length; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; assert.ok(a < 0, 'clockwise'); }
  assert.ok(inRings(half, 2, 0) && inRings(half, 2, -8), 'the near arm and the bottom\'s start reached');
  assert.ok(!inRings(half, 14, 0) && !inRings(half, 14, 9), 'the far arm not yet');
  assert.ok(!inRings(half, 8, 5), 'nor the gap between the arms');
  const all = frontRings(f, 1);
  for (const [x, y] of [[2, 9], [8, -8], [14, 9], [15.8, -9.8], [0.2, 9.8]] as const) assert.ok(inRings(all, x, y), `(${x}, ${y}) reached at the end`);
  assert.ok(!inRings(all, 8, 5), 'the gap never');
  assert.deepEqual(frontRings(f, 0), []);
  // The front itself: within the change, across the arm it has got to (about 4 degrees of it), not round the land reached.
  const lines = frontLines(f, 0.2);
  const across = lines.flat();
  assert.ok(across.length > 3);
  assert.ok(across.every(([x, y]) => x > -0.6 && x < 4.6 && y > -6.6 && y < 10.6), 'only in the near arm');
  const ys = across.map(([, y]) => y);
  assert.ok(Math.max(...ys) - Math.min(...ys) < 1.2, `one line across the arm (${Math.min(...ys)} to ${Math.max(...ys)})`);
  assert.equal(reachedAt(f, 2, 0, 0.5), true);
  assert.equal(reachedAt(f, 14, 9, 0.5), false);
});

test('the front\'s own lines (D137): across the land, up to its edges; never along a narrow gap or round an island not yet reached; patches closed', () => {
  // Two arms 0.4 degrees apart (about six cells), joined along the top: the front goes up the near one first.
  const rings: Rings = [[[0, 0], [2.4, 0], [2.4, 9.6], [2.8, 9.6], [2.8, 0], [4.8, 0], [4.8, 10], [0, 10]]];
  const f = buildFrontField(rings, { kind: 'lines', lonlat: [0, 0, 2.4, 0] }, { roughness: 0, seed: 1 })!;
  // A third of the way: the front is across the near block only (reaching a cell or two past its edge, which
  // cuts it); along the gap (2.4 to 2.8) and on the far block there is no line.
  for (const level of [0.2, 0.35]) {
    const lines = frontLines(f, level);
    assert.ok(lines.length >= 1, `a front at ${level}`);
    for (const l of lines) for (const [x, y] of l) assert.ok(!(x > 2.4 + 2.5 * f.dlon && y > 0.5 && y < 9.3), `no line along the gap or the far block at ${level}: (${x.toFixed(2)}, ${y.toFixed(2)})`);
    const xs = lines.flat().map(([x]) => x);
    // Up to the near block's edges (within a cell or so of them).
    assert.ok(Math.min(...xs) < 0.1 && Math.max(...xs) > 2.3, `edge to edge at ${level} (${Math.min(...xs).toFixed(2)} to ${Math.max(...xs).toFixed(2)})`);
  }
  // An island not yet reached: no line round it.
  const isl = buildFrontField([box(0, 0, 10, 10), box(13, 3, 17, 7)], { kind: 'lines', lonlat: [0, 0, 0, 10] }, { roughness: 0, seed: 1 })!;
  for (const l of frontLines(isl, 0.5)) for (const [x] of l) assert.ok(x < 10.2, `nothing round the island yet (${x.toFixed(2)})`);
  // Patches: closed lines, all within the change.
  const sc = buildFrontField([box(0, 0, 10, 10)], { kind: 'scatter' }, { roughness: 0, seed: 3 })!;
  const patches = frontLines(sc, 0.3);
  assert.ok(patches.some((l) => l.length > 3 && l[0][0] === l[l.length - 1][0] && l[0][1] === l[l.length - 1][1]), 'a patch inside the change: a closed line round it');
  // Unrounded rings for soft edges: the same land, fewer points.
  assert.ok(frontRings(f, 0.5, false).flat().length < frontRings(f, 0.5).flat().length);
});

test('where the land reached between two moments lies: a cell more all round; nothing when none is', () => {
  const f = buildFrontField([box(0, 0, 10, 10)], { kind: 'lines', lonlat: [0, 0, 0, 10] }, { roughness: 0, seed: 1 })!;
  const b = bandBounds(f, 0.4, 0.6)!;
  const cell = f.dlon;
  // About 4 to 6 degrees east (with a cell more), the whole height.
  assert.ok(Math.abs(b[0] - 4) < 2.5 * cell && Math.abs(b[2] - 6) < 2.5 * cell, `west and east (${b[0].toFixed(2)}, ${b[2].toFixed(2)})`);
  assert.ok(b[1] < 0.01 && b[3] > 9.99, `south and north (${b[1].toFixed(2)}, ${b[3].toFixed(2)})`);
  assert.equal(bandBounds(f, 1, 2), null);
});

test('where a front passes between two moments: a strip of blocks holding every place whose reaching changes, a fraction of the change', () => {
  const f = buildFrontField([box(0, 0, 20, 20)], { kind: 'lines', lonlat: [0, 0, 0, 20] }, { roughness: 0.4, seed: 9 })!;
  const total = 20 * 20;
  for (const [a, b] of [[0.30, 0.34], [0.34, 0.30], [0.7, 0.72], [0, 0.05]] as const) {
    const boxes = bandBoxes(f, a, b);
    assert.ok(boxes.length > 0);
    const inBoxes = (x: number, y: number) => boxes.some(([w, s, e, n]) => x >= w && x <= e && y >= s && y <= n);
    // Every place reached at one moment and not the other lies in a box.
    let changed = 0;
    for (let x = 0.1; x < 20; x += 0.2) for (let y = 0.1; y < 20; y += 0.2) {
      if (reachedAt(f, x, y, a) === reachedAt(f, x, y, b)) continue;
      changed++;
      assert.ok(inBoxes(x, y), `(${x.toFixed(1)}, ${y.toFixed(1)}) changes between ${a} and ${b}`);
    }
    assert.ok(changed > 0);
    // The boxes: within the field, and together far less than the change.
    let area = 0;
    for (const [w, s, e, n] of boxes) { assert.ok(e > w && n > s); area += (e - w) * (n - s); }
    assert.ok(area < 0.45 * total, `${area.toFixed(0)} of ${total} square degrees between ${a} and ${b}`);
  }
  // Nothing of the change in a span past its end; all of it in the whole span.
  assert.deepEqual(bandBoxes(f, 1.5, 2), []);
  const all = bandBoxes(f, 0, 1);
  let area = 0;
  for (const [w, s, e, n] of all) area += (Math.min(20, e) - Math.max(0, w)) * (Math.min(20, n) - Math.max(0, s));
  assert.ok(area > 0.99 * total, `the whole change in the whole span (${area})`);
});

test('an island of the change is reached from the nearest land taken, after it, across the water between', () => {
  const f = buildFrontField([box(0, 0, 10, 10), box(13, 3, 17, 7)], { kind: 'lines', lonlat: [0, 0, 0, 10] }, { roughness: 0, seed: 1 })!;
  const shore = timeAt(f, 9.8, 5), landing = timeAt(f, 13.2, 5), far = timeAt(f, 16.8, 5);
  assert.ok(shore < landing && landing < far, `the island after the shore facing it (${shore}, ${landing}, ${far})`);
  // The last place of all on the island (its far corners), the main land all reached before the crossing.
  const corners = [timeAt(f, 16.9, 3.1), timeAt(f, 16.9, 6.9)];
  assert.ok(Math.abs(Math.max(...corners) - 1) < 0.02, `the island's far corner last (${corners})`);
  assert.ok(Math.max(timeAt(f, 9.9, 0.1), timeAt(f, 9.9, 9.9)) < landing, 'the main land before the island');
});

test('several starting points: each place from the nearest; from the middle when the owner held nothing', () => {
  const two = buildFrontField([box(0, 0, 20, 4)], { kind: 'points', points: [[1, 2], [19, 2]] }, { roughness: 0, seed: 1 })!;
  assert.ok(timeAt(two, 10, 2) > 0.95, 'the middle last, where the pincers close');
  assert.ok(Math.abs(timeAt(two, 5, 2) - timeAt(two, 15, 2)) < 0.03, 'both pincers alike');
  const heart = buildFrontField([box(0, 0, 10, 10)], { kind: 'heart' }, { roughness: 0, seed: 1 })!;
  assert.ok(timeAt(heart, 5, 5) < 0.06, `the middle first (${timeAt(heart, 5, 5)})`);
  assert.ok(timeAt(heart, 0.2, 0.2) > 0.9, 'the corners last');
  const toward = buildFrontField([box(0, 0, 10, 10)], { kind: 'toward', point: [-30, 5] }, { roughness: 0, seed: 1 })!;
  assert.ok(timeAt(toward, 0.5, 5) < 0.1 && timeAt(toward, 9.5, 5) > 0.9, 'facing a place across the sea: from the side facing it');
});

test('a ragged front: the same for the same seed, another for another, still from the start to the end; patches when scattered', () => {
  const rings = [box(0, 0, 10, 10)], src = { kind: 'lines' as const, lonlat: [0, 0, 0, 10] };
  const a = buildFrontField(rings, src, { roughness: 0.7, seed: 7 })!, b = buildFrontField(rings, src, { roughness: 0.7, seed: 7 })!, c = buildFrontField(rings, src, { roughness: 0.7, seed: 8 })!;
  assert.deepEqual(Array.from(a.at), Array.from(b.at));
  assert.notDeepEqual(Array.from(a.at), Array.from(c.at));
  // Along a line parallel to the border, times differ (a clean front would reach it all at once).
  const clean = buildFrontField(rings, src, { roughness: 0, seed: 7 })!;
  const spread = (f: FrontField) => { const ts = [1, 3, 5, 7, 9].map((y) => timeAt(f, 5, y)); return Math.max(...ts) - Math.min(...ts); };
  assert.ok(spread(clean) < 0.03 && spread(a) > 0.08, `clean ${spread(clean)}, ragged ${spread(a)}`);
  assert.ok(timeAt(a, 0.3, 5) < 0.1, 'still from the border');
  const s = buildFrontField(rings, { kind: 'scatter' }, { roughness: 0, seed: 3 })!;
  let lo = 1, hi = 0;
  for (let x = 0.5; x < 10; x += 1) for (let y = 0.5; y < 10; y += 1) { const t = timeAt(s, x, y); lo = Math.min(lo, t); hi = Math.max(hi, t); }
  assert.ok(lo < 0.15 && hi > 0.85, `scattered over the whole span (${lo}, ${hi})`);
});

test('a coarser field of the same change (one seen small): the same front, ragged the same way, for a fraction of the work', () => {
  const ring: Array<[number, number]> = [];
  for (let i = 0; i < 240; i++) { const a = (i / 240) * Math.PI * 2, r = 8 + 2 * Math.sin(a * 5); ring.push([20 + r * Math.cos(a), 10 + r * Math.sin(a) * 0.8]); }
  const src = { kind: 'lines' as const, lonlat: [10, 6, 10, 14] };
  const fine = buildFrontField([ring], src, { roughness: 0.6, seed: 5, cells: 160 })!, coarse = buildFrontField([ring], src, { roughness: 0.6, seed: 5, cells: 48 })!;
  const other = buildFrontField([ring], src, { roughness: 0.6, seed: 6, cells: 160 })!;
  assert.ok(coarse.nx * coarse.ny < (fine.nx * fine.ny) / 6, `${coarse.nx}x${coarse.ny} against ${fine.nx}x${fine.ny}`);
  let same = 0, differs = 0, n = 0;
  for (let x = 14; x <= 26; x += 1.5) for (let y = 5; y <= 15; y += 1.5) {
    const a = timeAt(fine, x, y), b = timeAt(coarse, x, y), c = timeAt(other, x, y);
    if (!(a < Infinity && b < Infinity && c < Infinity)) continue;
    same += Math.abs(a - b); differs += Math.abs(a - c); n++;
  }
  assert.ok(n > 30);
  assert.ok(same / n < 0.035, `the same times at either fineness (${(same / n).toFixed(3)} apart on average)`);
  assert.ok(differs / n > 2 * (same / n), `nearer each other than another seed's (${(differs / n).toFixed(3)})`);
  // The land reached half way: the same places at either fineness, but for a few along the front.
  let agree = 0, places = 0;
  for (let x = 13; x <= 27; x += 0.5) for (let y = 4; y <= 16; y += 0.5) {
    if (!(timeAt(fine, x, y) < Infinity) || !inRings([ring], x, y)) continue;
    places++;
    if (reachedAt(fine, x, y, 0.5) === reachedAt(coarse, x, y, 0.5)) agree++;
  }
  assert.ok(places > 300 && agree / places > 0.95, `${agree} of ${places} places alike`);
});

test('slowed by the land (D142): a front goes round a mountain range where that is quicker and takes it last; open land as before', () => {
  // A square taken from its west side, a range across its middle from the south edge up to 14 degrees north.
  const rings = [box(0, 0, 20, 20)], src = { kind: 'lines' as const, lonlat: [0, 0, 0, 20] };
  const range = (lon: number, lat: number) => (lon > 8 && lon < 12 && lat < 14 ? 6 : 1);
  const plain = buildFrontField(rings, src, { roughness: 0, seed: 1 })!, slowed = buildFrontField(rings, src, { roughness: 0, seed: 1, slowAt: range })!;
  // In real time (the times are shares of the whole): before the range, the same; behind it, later than over open land.
  const at = (f: FrontField, x: number, y: number) => timeAt(f, x, y) * f.travel;
  assert.ok(Math.abs(at(slowed, 5, 5) - at(plain, 5, 5)) < 0.4, 'the same before the range');
  assert.ok(at(slowed, 16, 5) > at(plain, 16, 5) + 3, `later behind the range (${at(slowed, 16, 5).toFixed(1)} against ${at(plain, 16, 5).toFixed(1)})`);
  // Round its northern end, not through it: the land behind it is reached sooner than the range's own middle would allow.
  const through = at(plain, 8, 5) + 4 * 6 + 4;
  assert.ok(at(slowed, 16, 5) < through - 1, `round the end (${at(slowed, 16, 5).toFixed(1)}) rather than through (${through.toFixed(1)})`);
  // North of the range's end the way is open: the far side there is reached as over open land.
  assert.ok(Math.abs(at(slowed, 16, 18) - at(plain, 16, 18)) < 0.6, 'open land north of the range as before');
  // The range's far side falls after the land on either side of it: it is closed in on from both.
  assert.ok(timeAt(slowed, 11.5, 3) > timeAt(slowed, 13, 3) && timeAt(slowed, 11.5, 3) > timeAt(slowed, 7, 3), `the range's far side after the land on either side (${timeAt(slowed, 11.5, 3).toFixed(3)}, ${timeAt(slowed, 13, 3).toFixed(3)}, ${timeAt(slowed, 7, 3).toFixed(3)})`);
  assert.ok(slowed.travel > plain.travel + 2, 'the whole change takes longer');
  // Nothing slower than open land: the same field.
  const same = buildFrontField(rings, src, { roughness: 0, seed: 1, slowAt: () => 1 })!;
  assert.deepEqual(Array.from(same.at), Array.from(plain.at));
});

test('a change across the 180th meridian; too small or too large to be drawn', () => {
  const f = buildFrontField([[[170, 0], [-170, 0], [-170, 10], [170, 10]]], { kind: 'lines', lonlat: [170, 0, 170, 10] }, { roughness: 0, seed: 1 })!;
  assert.ok(f);
  assert.ok(f.nx * f.dlon < 40, 'one grid across the meridian, not round the world');
  assert.ok(timeAt(f, 171, 5) < timeAt(f, 179.5, 5) && timeAt(f, 179.5, 5) < timeAt(f, 180 + 9.5, 5), 'eastward across it');
  const all = frontRings(f, 1);
  assert.ok(all.length >= 1 && all.every((r) => r.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y))));
  assert.equal(buildFrontField([[[0, 0], [0, 0], [0, 0]]], { kind: 'heart' }, { roughness: 0, seed: 1 }), null);
  // A band right round the planet.
  const band: Array<[number, number]> = [];
  for (let x = -180; x <= 180; x += 30) band.push([x, 60]);
  for (let x = 180; x >= -180; x -= 30) band.push([x, -60]);
  assert.equal(buildFrontField([band], { kind: 'heart' }, { roughness: 0, seed: 1 }), null);
});

test('a front field is quick to make for a change of 160 cells across, and its lines quick to trace', () => {
  const ring: Array<[number, number]> = [];
  for (let i = 0; i < 400; i++) { const a = (i / 400) * Math.PI * 2, r = 8 + 2 * Math.sin(a * 7); ring.push([20 + r * Math.cos(a), 45 + r * Math.sin(a) * 0.7]); }
  const t0 = performance.now();
  const f = buildFrontField([ring], { kind: 'lines', lonlat: [12, 45, 13, 47] }, { roughness: 0.5, seed: 2 })!;
  const t1 = performance.now();
  for (let k = 0; k < 10; k++) frontRings(f, k / 10);
  const t2 = performance.now();
  assert.ok(t1 - t0 < 400, `made in ${(t1 - t0).toFixed(0)} ms`);
  assert.ok((t2 - t1) / 10 < 40, `traced in ${((t2 - t1) / 10).toFixed(1)} ms`);
});

test('a dissolve goes at an even pace whatever its pattern (D147): the share of the land that has changed hands is the share of the time gone', () => {
  const rings = [box(0, 0, 14, 9)];
  for (const seed of [1, 2, 3, 7, 19, 101, 4242, 99991]) {
    const f = buildFrontField(rings, { kind: 'scatter' }, { roughness: 0, seed })!;
    let n = 0;
    for (let c = 0; c < f.inside.length; c++) n += f.inside[c];
    for (const p of [0.1, 0.25, 0.5, 0.75, 0.9]) {
      let taken = 0;
      for (let c = 0; c < f.inside.length; c++) if (f.inside[c] && f.at[c] <= p) taken++;
      assert.ok(Math.abs(taken / n - p) < 0.01, `seed ${seed}: ${(100 * taken / n).toFixed(1)}% taken at ${p * 100}% of the time`);
    }
    // The first cell at the start, the last at the end, and none outside the span.
    let lo = Infinity, hi = -Infinity;
    for (let c = 0; c < f.inside.length; c++) if (f.inside[c]) { lo = Math.min(lo, f.at[c]); hi = Math.max(hi, f.at[c]); }
    assert.ok(lo === 0 && Math.abs(hi - 1) < 1e-6, `seed ${seed}: from ${lo} to ${hi}`);
  }
  // Still in patches: at half time the land taken is in several pieces, not one front.
  const f = buildFrontField(rings, { kind: 'scatter' }, { roughness: 0, seed: 7 })!;
  assert.ok(frontRings(f, 0.5).length >= 3, `${frontRings(f, 0.5).length} pieces at half time`);
});

// ---- (D9003) a front that leaves from where its owner stands
test('seeds: land its owner still stands on is its from the first moment, and the front goes on from there', () => {
  const f = buildFrontField([box(0, 0, 10, 10)], { kind: 'seeds', lonlat: [0, 0, 0, 10], held: (lon) => lon < 4 }, { roughness: 0, seed: 1 })!;
  assert.ok(f.still, 'the field says that some of it is held from the start');
  for (const y of [1, 5, 9]) {
    assert.equal(timeAt(f, 1, y), 0); assert.equal(timeAt(f, 3, y), 0);
    assert.ok(timeAt(f, 6, y) > 0.2 && timeAt(f, 9, y) > timeAt(f, 6, y), `beyond it: later the farther (${timeAt(f, 6, y)}, ${timeAt(f, 9, y)})`);
  }
  assert.ok(timeAt(f, 9.8, 5) > 0.9, 'the far side last');
});

test('seeds with times: the front waits where the land beside it is reached late, and still arrives at 1', () => {
  // The border's lower half is reached at 0, its upper half at 0.5.
  const f = buildFrontField([box(0, 0, 10, 10)], { kind: 'seeds', lonlat: [0, 0, 0, 5, 0, 5, 0, 10], times: [0, 0, 0.5, 0.5] }, { roughness: 0, seed: 1 })!;
  assert.ok(timeAt(f, 0.5, 1) < 0.1, `beside the early stretch: at once (${timeAt(f, 0.5, 1)})`);
  assert.ok(timeAt(f, 0.5, 9) >= 0.3, `beside the late stretch: it waits (${timeAt(f, 0.5, 9)})`);
  let last = 0;
  for (let k = 0; k < f.at.length; k++) if (f.inside[k] && f.at[k] > last) last = f.at[k];
  assert.ok(last > 0.97 && last <= 1.0001, `the last place at 1 (${last})`);
});

test('seeds with times: the last place is reached at 1, to a two-thousandth, however the border opens (D9025)', () => {
  const ways: Record<string, (u: number) => number> = { 'late all alike': () => 0.7, 'from one end to the other': (u) => 0.9 * u, 'up and down': (u) => 0.4 + 0.5 * Math.sin(9 * u) ** 2, 'hardly any time left': (u) => (u < 0.2 ? 0.95 : 1.3), 'one half at once, the other never in time': (u) => (u < 0.5 ? 0 : 1.5) };
  for (const [name, at] of Object.entries(ways)) for (const cells of [32, 108]) for (const rings of [[box(0, 0, 10, 10)], [box(0, 0, 10, 10), box(11, 2, 14, 8)]]) for (const slowAt of [undefined, (x: number, y: number) => (x > 3 && x < 5 && y > 2 ? 4 : 1)]) {
    const lonlat: number[] = [], times: number[] = [];
    for (let i = 0; i < 20; i++) { lonlat.push(0, i / 2, 0, (i + 1) / 2); times.push(at(i / 20), at((i + 1) / 20)); }
    const f = buildFrontField(rings, { kind: 'seeds', lonlat, times }, { roughness: 0, seed: 1, cells, slowAt })!;
    let last = 0;
    for (let k = 0; k < f.at.length; k++) if (f.inside[k] && f.at[k] > last) last = f.at[k];
    assert.ok(last > 0.9995 && last <= 1, `${name}, ${cells} cells, ${rings.length} pieces${slowAt ? ', mountains' : ''}: ${last}`);
  }
});

test('seeds: a piece across a gap is landed on all along the coast facing the front, not at one point', () => {
  const f = buildFrontField([box(0, 0, 10, 10), box(11, 2, 14, 8)], { kind: 'seeds', lonlat: [0, 0, 0, 10] }, { roughness: 0, seed: 1 })!;
  const a = timeAt(f, 11.2, 3), b = timeAt(f, 11.2, 5), c = timeAt(f, 11.2, 7);
  assert.ok(Math.abs(a - b) < 0.05 && Math.abs(c - b) < 0.05, `the near coast together (${a}, ${b}, ${c})`);
  assert.ok(timeAt(f, 13.8, 5) > b, 'the far coast later');
});

// ---- (D9020) a step of a run drawn by hand: from its border to where it comes to rest in the whole of its time, where that is steadier
/** How unevenly the land falls: the spread of what falls in each twentieth of the time, against an even share. */
const uneven = (f: FrontField) => {
  const taken = new Float64Array(20);
  let all = 0;
  for (let c = 0; c < f.at.length; c++) if (f.inside[c]) { taken[Math.min(19, Math.floor(f.at[c] * 20))]++; all++; }
  return Math.sqrt(taken.reduce((n, x) => n + ((x * 20) / all - 1) ** 2, 0) / 20);
};
test('seeds that come to rest: a band wide at one end falls evenly, all of its line on the way until the end; a tongue and a square stay as they were', () => {
  const way = (ring: Array<[number, number]>, until: number[], more: object, cells = 160) => buildFrontField([ring], { kind: 'seeds', lonlat: [ring[0][0], 0, ring[1][0], 0], ...(until.length ? { until, ...more } : {}) } as any, { roughness: 0, seed: 1, cells })!;
  const band: Array<[number, number]> = [[0, 0], [10, 0], [10, 1], [0, 3]], far = [10, 1, 0, 3];
  const plain = way(band, [], {}), told = way(band, far, { ifEven: true });
  assert.deepEqual(told.at, way(band, far, {}).at, 'the band goes from the one border to the other');
  assert.ok(uneven(told) < 0.5 * uneven(plain), `evenly (${uneven(plain).toFixed(2)} before, ${uneven(told).toFixed(2)})`);
  assert.ok(timeAt(told, 9.5, 0.98) > 0.85 && timeAt(told, 0.5, 2.8) > 0.85, 'both ends arrive at the end');
  assert.ok(timeAt(plain, 9.5, 0.98) < 0.45, 'without it the narrow end has long arrived');
  for (const [name, ring] of [['a tongue', box(0, 0, 1.5, 8)], ['a square', box(0, 0, 4, 4)]] as const) {
    const w = ring[1][0], h = ring[2][1], round = [w, 0, w, h, w, h, 0, h, 0, h, 0, 0];
    assert.deepEqual(way([...ring], round, { ifEven: true }).at, way([...ring], [], {}).at, `${name} as it was`);
  }
  // The same way at every size it is drawn at.
  for (const cells of [40, 96, 250]) assert.deepEqual(way(band, far, { ifEven: true }, cells).at, way(band, far, {}, cells).at, `at ${cells} cells`);
});

test('seeds that come to rest: a border along the edges of the cells sets off along all of it, not only by its corner', () => {
  const f = buildFrontField([box(0, 0, 4, 4)], { kind: 'seeds', lonlat: [0, 0, 4, 0], until: [4, 0, 4, 4, 4, 4, 0, 4, 0, 4, 0, 0] }, { roughness: 0, seed: 1, cells: 160 })!;
  assert.ok(timeAt(f, 2, 0.05) < 0.05, `its middle at once (${timeAt(f, 2, 0.05)})`);
  assert.ok(Math.abs(timeAt(f, 2, 1) - 1 / 3) < 0.03, `a degree on, with two to the nearest side: a third (${timeAt(f, 2, 1)})`);
});
