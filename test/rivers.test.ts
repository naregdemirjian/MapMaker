// Rivers (Stage 8, D99): Earth's from Natural Earth, ranked by size; a planet's worked out from its
// heights, flowing downhill to the sea or into another river, the same every time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { riversOf, type RiverRain } from '../src/terrain/rivers.ts';
import { riversNow, runsRivers } from '../src/terrain/river-cache.ts';
import { withBends, bendAt } from '../src/terrain/river-bends.ts';
import { decodeRivers, type BasemapFile } from '../src/render-engine/basemap.ts';
import type { ElevationGrid } from '../src/terrain/grid.ts';
import { generatePlanet, planetParamsOf } from '../src/terrain/planet.ts';
import { SHOW_ITEMS } from '../src/world-model/world-settings.ts';

const W = 360, H = 180;
/** A world of 1° cells: heights from a function of longitude and latitude (cell centres). */
const world = (f: (lon: number, lat: number) => number): ElevationGrid => {
  const data = new Int16Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) data[j * W + i] = Math.round(f(-179.5 + i, 89.5 - j));
  return { width: W, height: H, step: 1, data };
};
const at = (g: ElevationGrid, lon: number, lat: number) => g.data[Math.floor(90 - lat) * W + ((Math.floor(lon + 180) % W) + W) % W];
/** An island: a cone 3,000 m high and 20° across, with ridges so the water gathers in valleys. */
const island = world((lon, lat) => {
  const r = Math.hypot(lon, lat);
  return r > 20 ? -1000 : 3000 * (1 - r / 20) + 150 * Math.cos(6 * Math.atan2(lat, lon)) * (r / 20) + 1;
});

test('a planet\'s rivers run downhill from their sources to the sea or into another river', () => {
  const { lines, ranks } = riversOf(island, 0.05);
  assert.ok(lines.coordinates.length >= 4, `rivers found (${lines.coordinates.length})`);
  assert.equal(ranks.length, lines.coordinates.length);
  const sea = (p: number[]) => at(island, p[0], p[1]) <= 0;
  const onRiver = new Set<string>();
  for (const line of lines.coordinates) for (const p of line) onRiver.add(`${p[0]},${p[1]}`);
  for (const line of lines.coordinates) {
    for (let q = 1; q < line.length; q++) {
      const a = at(island, line[q - 1][0], line[q - 1][1]), b = at(island, line[q][0], line[q][1]);
      assert.ok(b <= a, `downhill (${a} m then ${b} m)`);
      assert.ok(Math.abs(line[q][0] - line[q - 1][0]) <= 1.01 && Math.abs(line[q][1] - line[q - 1][1]) <= 1.01, 'from cell to neighbouring cell');
    }
    const end = line[line.length - 1];
    // It ends in the sea, or where it meets a river traced before it (a point of another line).
    const joins = lines.coordinates.some((other) => other !== line && other.some((p) => p[0] === end[0] && p[1] === end[1]));
    assert.ok(sea(end) || joins, `ends at the sea or a river (${end})`);
  }
  for (const r of ranks) assert.ok(Number.isInteger(r) && r >= 0 && r <= 9);
  assert.equal(Math.min(...ranks), 0, 'the greatest river ranks 0');
});

test('hollows are filled: water caught in a basin still finds its way to the sea', () => {
  // A plateau sloping to the sea in the west, with a deep basin in the middle and a rim around it.
  const basin = world((lon, lat) => {
    if (Math.abs(lat) > 30 || lon < -40 || lon > 40) return -500;
    const r = Math.hypot(lon - 10, lat);
    return 400 + (lon + 40) * 20 - (r < 8 ? 1200 * (1 - r / 8) : 0);
  });
  const { lines } = riversOf(basin, 0.05);
  assert.ok(lines.coordinates.length > 0);
  for (const line of lines.coordinates) {
    const end = line[line.length - 1];
    const joins = lines.coordinates.some((other) => other !== line && other.some((p) => p[0] === end[0] && p[1] === end[1]));
    assert.ok(at(basin, end[0], end[1]) <= 0 || joins, `no river ends in the basin (${end})`);
  }
});

test('the same heights always give the same rivers; a world of sea or of land alone has none', () => {
  const planet = generatePlanet(planetParamsOf({ seed: 11, preset: 'earthlike' })!);
  const a = riversOf(planet), b = riversOf(planet);
  assert.deepEqual(a, b);
  assert.ok(a.lines.coordinates.length > 50, `a planet has many rivers (${a.lines.coordinates.length})`);
  // Longitudes run on across the 180th meridian (no line jumps from one edge of the map to the other).
  for (const line of a.lines.coordinates) for (let q = 1; q < line.length; q++) assert.ok(Math.abs(line[q][0] - line[q - 1][0]) < 1);
  assert.deepEqual(riversOf(world(() => -100)).lines.coordinates, []);
  assert.deepEqual(riversOf(world(() => 100)).lines.coordinates, []);
});

test('(D4023) a quick world without water has no rivers of its own: a barren moon, a gas giant, a volcanic world; the others have', () => {
  const of = (preset: string) => runsRivers(planetParamsOf({ seed: 7, preset }));
  assert.deepEqual(['moon', 'gas', 'volcanic'].map(of), [false, false, false]);
  assert.deepEqual(['earthlike', 'desert', 'ocean', 'ice'].map(of), [true, true, true, true]);
  // (Not a quick planet: the Earth, a simulated planet, a blank one.)
  assert.ok(runsRivers(null) && runsRivers(undefined));
});

test('(D337) a map\'s rivers are lines laid evenly through their cells: the same rivers in the same cells, no corners, joined where they join', () => {
  const planet = generatePlanet(planetParamsOf({ seed: 11, preset: 'earthlike' })!);
  const rain: RiverRain = { width: 8, height: 4, data: new Float32Array(32).fill(600), radiusKm: 6371, yearSeconds: 31_557_600, key: 'wet' };
  for (const [name, grid, share, r] of [['an island', island, 0.05, null], ['a planet', planet, undefined, null], ['a planet with its rain', planet, undefined, rain]] as const) {
    const plain = riversOf(grid, share, r), laid = riversOf(grid, share, r, true);
    const cw = 360 / grid.width, ch = 180 / grid.height;
    assert.ok(plain.lines.coordinates.length > 3, name);
    assert.equal(laid.lines.coordinates.length, plain.lines.coordinates.length, `${name}: the same rivers`);
    assert.deepEqual(laid.ranks, plain.ranks);
    assert.equal(!!laid.flows, !!r);
    let turnsPlain = 0, turnsLaid = 0, piecesPlain = 0, piecesLaid = 0, compass = 0, far = 0;
    const turn = (a: number[], b: number[], c: number[]) => { const d = Math.abs(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])); return Math.min(d, 2 * Math.PI - d) * 180 / Math.PI; };
    plain.lines.coordinates.forEach((line, n) => {
      const even = laid.lines.coordinates[n];
      // Four pieces to each stretch between two cells, through a point for each cell.
      assert.equal(even.length, (line.length - 1) * 4 + 1);
      for (let q = 0; q < line.length; q++) {
        // Each cell's point stays in its cell or at the edge of the next (within a cell's size of its middle).
        const d = Math.hypot((even[q * 4][0] - line[q][0]) / cw, (even[q * 4][1] - line[q][1]) / ch);
        assert.ok(d <= 1, `${name}: a point ${d.toFixed(2)} cells from its cell's middle`);
        far = Math.max(far, d);
      }
      // It ends where the plain line ends if that is the sea (the sea's cell), or on a point of the river it joins.
      const end = even[even.length - 1], plainEnd = line[line.length - 1];
      const atSea = grid.data[Math.min(grid.height - 1, Math.floor((90 - plainEnd[1]) / ch)) * grid.width + ((Math.floor((plainEnd[0] + 180) / cw) % grid.width) + grid.width) % grid.width] <= 0;
      if (atSea) assert.deepEqual(end, plainEnd);
      else assert.ok(laid.lines.coordinates.some((other) => other !== even && other.some((p) => p[1] === end[1] && Math.abs((((p[0] - end[0]) % 360) + 540) % 360 - 180) < 1e-9)), `${name}: a river joins another at one of its points`);
      for (let q = 1; q + 1 < line.length; q++) { piecesPlain++; if (turn(line[q - 1], line[q], line[q + 1]) >= 44) turnsPlain++; }
      for (let q = 1; q + 1 < even.length; q++) {
        piecesLaid++;
        if (turn(even[q - 1], even[q], even[q + 1]) >= 44) turnsLaid++;
        const h = (Math.atan2((even[q + 1][1] - even[q][1]) / ch, (even[q + 1][0] - even[q][0]) / cw) * 180 / Math.PI + 360) % 45;
        if (h < 0.5 || h > 44.5) compass++;
      }
      if (r) {
        const f = laid.flows![n], g = plain.flows![n];
        assert.equal(f.length, even.length);
        for (let q = 0; q < line.length; q++) assert.equal(f[q * 4], g[q]);
      }
    });
    // The plain lines turn by eighths of a circle at every bend; the laid ones hardly anywhere so sharply, and
    // seldom run along one of the map's eight directions.
    assert.ok(turnsPlain / piecesPlain > 0.2, `${name}: corners before (${turnsPlain} of ${piecesPlain})`);
    assert.ok(turnsLaid / piecesLaid < 0.01, `${name}: no corners (${turnsLaid} of ${piecesLaid})`);
    assert.ok(compass / piecesLaid < 0.35, `${name}: not along the map's eight directions (${compass} of ${piecesLaid})`);
    assert.ok(far > 0.2, `${name}: the points are moved (${far.toFixed(2)})`);
    // A map's rivers (drawn, exported, followed by the smart brushes) are the laid ones, with small bends (D344).
    assert.deepEqual(riversNow(grid, `test-laid:${name}`, r), withBends(r || share === undefined ? laid : riversOf(grid, undefined, null, true), r?.radiusKm));
    // The same every time.
    assert.deepEqual(riversOf(grid, share, r, true), laid);
  }
});

test('(D344) a map\'s rivers have small bends: the same rivers, a few km from their laid lines at most, still joined, the same every time', () => {
  const planet = generatePlanet(planetParamsOf({ seed: 11, preset: 'earthlike' })!);
  const rain: RiverRain = { width: 8, height: 4, data: new Float32Array(32).fill(600), radiusKm: 6371, yearSeconds: 31_557_600, key: 'wet' };
  const laid = riversOf(planet, undefined, rain, true), bent = withBends(laid, 6371);
  assert.equal(bent.lines.coordinates.length, laid.lines.coordinates.length);
  assert.deepEqual(bent.ranks, laid.ranks);
  const km = (a: number[], b: number[]) => Math.hypot((a[0] - b[0]) * Math.cos((a[1] * Math.PI) / 180), a[1] - b[1]) * 111.19;
  let most = 0, pieces = 0, longest = 0, moved = 0;
  bent.lines.coordinates.forEach((line, n) => {
    const was = laid.lines.coordinates[n];
    assert.equal(bent.flows![n].length, line.length);
    // Its ends where they were, moved by the field alone: a river that joins another still meets it at one of its points.
    for (const [p, q] of [[line[0], was[0]], [line[line.length - 1], was[was.length - 1]]]) { const d = km(p, q); most = Math.max(most, d); }
    const end = line[line.length - 1];
    const joins = bent.lines.coordinates.some((other) => other !== line && other.some((p) => Math.abs(p[1] - end[1]) < 1e-9 && Math.abs((((p[0] - end[0]) % 360) + 540) % 360 - 180) < 1e-9));
    const wasJoins = laid.lines.coordinates.some((other) => other !== was && other.some((p) => p[1] === was[was.length - 1][1] && Math.abs((((p[0] - was[was.length - 1][0]) % 360) + 540) % 360 - 180) < 1e-9));
    if (wasJoins) assert.ok(joins, 'a river that joined another still joins it');
    for (let q = 1; q < line.length; q++) { pieces++; longest = Math.max(longest, km(line[q - 1], line[q])); }
    moved = Math.max(moved, km(line[0], was[0]));
  });
  assert.ok(most < 6, `moved a few km at most (${most.toFixed(2)})`);
  assert.ok(moved > 0.5, `moved (${moved.toFixed(2)} km)`);
  assert.ok(longest < 1.5, `pieces short enough to bend (${longest.toFixed(2)} km)`);
  assert.ok(pieces > laid.lines.coordinates.reduce((s, l) => s + l.length, 0) * 2);
  // The same field everywhere, the same every time; across the 180th meridian the same place moves alike.
  assert.deepEqual(withBends(laid, 6371), bent);
  const [e1, n1] = bendAt(179.99, 10, 6371), [e2, n2] = bendAt(-180.01, 10, 6371);
  assert.ok(Math.abs(e1 - e2) < 0.05 && Math.abs(n1 - n2) < 0.05);
});

test('Earth\'s rivers: Natural Earth at 1:50m and 1:10m, ranked; the Rivers item in Show', () => {
  for (const [scale, least] of [['50m', 300], ['10m', 1500]] as const) {
    const file = JSON.parse(readFileSync(`data/natural-earth/rivers-${scale}.json`, 'utf8')) as BasemapFile;
    const rivers = decodeRivers(file);
    assert.ok(rivers.lines.coordinates.length > least, `${scale}: ${rivers.lines.coordinates.length} lines`);
    assert.equal(rivers.ranks.length, rivers.lines.coordinates.length);
    assert.ok(rivers.ranks.every((r) => r >= 0 && r <= 12));
    assert.ok(rivers.ranks.some((r) => r <= 1), 'the greatest rivers are there');
    // The Amazon at Manaus, the Nile in Egypt.
    const near = (lon: number, lat: number, d: number) => rivers.lines.coordinates.some((l) => l.some((p) => Math.abs(p[0] - lon) < d && Math.abs(p[1] - lat) < d));
    assert.ok(near(-60, -3.1, 0.4), 'the Amazon at Manaus');
    assert.ok(near(31, 30.5, 1), 'the Nile in Egypt');
    assert.ok(!near(-40, 30, 5), 'no river in the middle of the Atlantic');
  }
  assert.ok(SHOW_ITEMS.some((i) => i.key === 'rivers'));
});
