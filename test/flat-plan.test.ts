// Flat maps as real maps (D381): any rectangle in its own unit, things in plan metres, ground of heights.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import { planOf, lonLatOfPlan, UNITS, unitOf, roundLength, formatLength, createFlatPlan, flatOf, flatSizeText, setFlat, addThings, updateThing, removeThings, thingsOf, addLayer, changeLayer, deleteLayer, groundCellFor, sheetBox, flatFit, radiusOf } from '../src/domain/flat.ts';
import { heightsOf, sculptGround, applyRecipe, contourLines, downhill, lakeOutline, carveAlong, heightAt, autoInterval, contourIntervalOf, heightsFromPicture, spillLevel, spotHeights } from '../src/domain/flat-ground.ts';
import { resizeFlat, frameSized } from '../src/domain/flat-size.ts';
import { streetGrid, housesAlong, fillBlock, riverOutline, waterIndex, isWaterAt, scatterInArea, ringArea, snapToRoad, blockAt, ringsOverlap, lineUp } from '../src/domain/flat-things.ts';
import { mapGeoJSON } from '../src/domain/data-export.ts';
import { SYMBOLS, symbolPaths } from '../src/render-engine/flat-symbols.ts';

const fresh = () => { const w = new World(); cmd.seedProject(w, 'Flat'); return w; };
const town = (w: World, ground = true) => createFlatPlan(w, { name: 'Lowtown', width: 6000, height: 3000, ground }).result;

test('plan metres and degrees on the hidden sphere convert back and forth', () => {
  const R = 1e6;
  for (const [x, y] of [[0, 0], [1234.5, -987.25], [-40000, 30000]]) {
    const [lon, lat] = lonLatOfPlan(x, y, R), [bx, by] = planOf(lon, lat, R);
    assert.ok(Math.abs(bx - x) < 1e-6 && Math.abs(by - y) < 1e-6, `${x},${y} → ${bx},${by}`);
  }
});

test('lengths in the map’s own unit: round steps for the scale bar, words for people', () => {
  const [m, mi, ft] = [UNITS[0], UNITS.find((u) => u.id === 'mi')!, UNITS.find((u) => u.id === 'ft')!];
  assert.deepEqual(roundLength(740, m), { metres: 500, text: '500 m' });
  assert.equal(roundLength(2600, m).text, '2 km');
  assert.equal(roundLength(3000, ft).text, '1 mi');
  assert.equal(roundLength(900, ft).text, '2,000 ft');
  assert.equal(formatLength(1609.344 * 3, mi), '3 mi');
  const league = unitOf({ id: 'own', name: 'league', metres: 4800 });
  assert.equal(league.metres, 4800);
  assert.equal(formatLength(4800 * 2.5, league), '2.5 leagues');
  assert.equal(roundLength(4800 * 7, league).text, '5 leagues');
  assert.equal(unitOf({ id: 'own', name: '', metres: 3 }).id, 'm', 'an own unit needs a name');
});

test('a new flat map: any rectangle, its unit, its look, its ground; an old one keeps its look', () => {
  const w = fresh();
  const id = town(w);
  const sp = w.get('map_space', id)!, f = flatOf(sp)!;
  assert.equal(f.width, 6000);
  assert.equal(f.height, 3000);
  assert.equal(f.look, 'topographic');
  assert.ok(f.ground, 'ground of its own');
  assert.equal(f.ground!.cell, groundCellFor(6000, 3000));
  assert.equal(flatSizeText(sp), '6 × 3 km');
  assert.ok(f.layers.some((l) => l.group === 'roads') && f.layers.some((l) => l.group === 'names'), 'a layer for every kind');
  assert.equal(w.all('layer').find((l) => l.space_id === id)?.name, 'Districts');
  // The whole rectangle lies on the hidden sphere's plan (D44's 5° either side).
  const [lon, lat] = lonLatOfPlan(3000, 1500, sp.radius_m!);
  assert.ok(Math.abs(lon) <= 5 && Math.abs(lat) <= 5);
  // A flat map made before: its width, square, the plain look, no ground.
  const old = cmd.createFlatMap(w, 'Old', 10).result;
  const of = flatOf(w.get('map_space', old))!;
  assert.equal(of.width, 10000);
  assert.equal(of.height, 10000);
  assert.equal(of.look, 'plain');
  assert.equal(of.ground, null);
  assert.equal(flatSizeText(w.get('map_space', old)), '10 km wide');
  // Its size and unit change; (D8065) past its first size its sphere grows with it, up to 5,000 km.
  setFlat(w, id, { unit: UNITS.find((u) => u.id === 'mi')! });
  resizeFlat(w, id, frameSized(f, 6000, 4000));
  assert.equal(flatSizeText(w.get('map_space', id)), '3.7 × 2.5 mi');
  assert.throws(() => resizeFlat(w, id, frameSized(f, 6_000_000, 4000)), /at most/);
});

test('things in plan metres: added, changed, removed, each one undo step; layers by kind', () => {
  const w = fresh();
  const id = town(w, false);
  const r = addThings(w, id, [{ kind: 'road', geom: [-1000.123, 0, 1000, 0], props: { cls: 'main' } }, { kind: 'name', name: 'Lowtown', geom: [0, 100] }]);
  assert.equal(thingsOf(w, id).length, 2);
  assert.deepEqual(thingsOf(w, id).find((t) => t.kind === 'road')!.geom, [-1000.12, 0, 1000, 0], 'to the centimetre');
  w.applyDiffs(invertDiffs(r.diffs));
  assert.equal(thingsOf(w, id).length, 0, 'undone in one step');
  w.applyDiffs(r.diffs);
  const [road] = r.result;
  updateThing(w, road, { name: 'High Street', props: { width: 10 } });
  assert.equal(thingsOf(w, id).find((t) => t.id === road)!.name, 'High Street');
  assert.equal(thingsOf(w, id).find((t) => t.id === road)!.props.cls, 'main', 'its other settings kept');
  const extra = addLayer(w, id, 'roads', 'Old roads').result;
  updateThing(w, road, { layer: extra });
  changeLayer(w, id, extra, { hidden: true, move: -1 });
  const f = flatOf(w.get('map_space', id))!;
  const roads = f.layers.filter((l) => l.group === 'roads');
  assert.equal(roads[0].id, extra, 'moved up within its group');
  assert.ok(roads[0].hidden);
  deleteLayer(w, id, extra);
  assert.equal(thingsOf(w, id).filter((t) => t.kind === 'road').length, 0, 'the layer went with what was on it');
  removeThings(w, thingsOf(w, id).map((t) => t.id));
  assert.equal(thingsOf(w, id).length, 0);
});

test('ground: made, sculpted, from a picture; contours; water runs downhill; a hollow holds a lake', () => {
  const w = fresh();
  const id = town(w);
  assert.equal(heightsOf(w, id)!.max, 20, 'even ground at first');
  applyRecipe(w, id, 'valley', 7, 120);
  const hs = heightsOf(w, id)!;
  assert.ok(hs.max - hs.min > 60, `relief ${hs.max - hs.min}`);
  assert.ok(w.all('flat_tile').some((t) => t.space_id === id), 'kept in tiles');
  // A raise brush lifts the ground under it, not far from it.
  const before = heightAt(hs, 500, 500), far = heightAt(hs, -2500, -1200);
  sculptGround(w, id, { brush: 'raise', points: [[500, 500]], radius: 200, strength: 30 });
  const after = heightsOf(w, id)!;
  assert.ok(heightAt(after, 500, 500) > before + 10, 'raised');
  assert.ok(Math.abs(heightAt(after, -2500, -1200) - far) < 1e-3, 'untouched far away');
  // Contours: closed or ending at the map's edge, at round heights.
  const iv = autoInterval(after.max - after.min);
  const cs = contourLines(after, iv);
  assert.ok(cs.length > 3 && cs.every((c) => c.level % iv === 0));
  // A river from high ground goes downhill all the way, or nearly (it may cross a flat).
  const hiX = 500, hiY = 500;
  const line = downhill(after, hiX, hiY, 0);
  assert.ok(line.length >= 6);
  const hStart = heightAt(after, line[0], line[1]), hEnd = heightAt(after, line[line.length - 2], line[line.length - 1]);
  assert.ok(hEnd < hStart, `downhill ${hStart} → ${hEnd}`);
  // Its valley cut in: lower along the line.
  const c = carveAlong(w, id, line, 8, 60)!;
  assert.ok(c.box);
  // A hollow made with the lower brush holds a lake.
  sculptGround(w, id, { brush: 'lower', points: [[1500, -600]], radius: 220, strength: 25 });
  const g = heightsOf(w, id)!, low = heightAt(g, 1500, -600);
  const ring = lakeOutline(g, 1500, -600, low + 4);
  assert.ok(ring && ring.length >= 8, 'a shore');
  assert.ok(ringArea(ring!) > 1000 && ringArea(ring!) < 600000, `lake area ${ringArea(ring!)}`);
  // Clicked off its bottom, on a bumpy floor, the water still rises from the bottom, as far as asked (D382).
  const off = heightAt(g, 1540, -600);
  assert.ok(Math.abs(spillLevel(g, 1540, -600, 3) - (off + 3)) < 1e-6, 'rises as asked inside the hollow');
  // Too much water spills at the rim, never above it.
  const brim = spillLevel(g, 1500, -600, 500);
  assert.ok(brim > low + 5 && brim < low + 200, `brim ${brim}`);
  // A height picture: black low, white high.
  const grey = new Float32Array(4 * 2).map((_, i) => (i % 4) / 3);
  heightsFromPicture(w, id, grey, 4, 2, 10, 310);
  const p = heightsOf(w, id)!;
  assert.ok(Math.abs(p.min - 10) < 1 && Math.abs(p.max - 310) < 1);
  assert.ok(heightAt(p, 2900, 0) > heightAt(p, -2900, 0) + 250, 'high in the east');
});

test('water finds the valley floor; a flat hilltop has one height (D382)', () => {
  const w = fresh();
  const id = createFlatPlan(w, { name: 'Vale', width: 4000, height: 3000, ground: true }).result;
  applyRecipe(w, id, 'valley', 4, 120);
  const hs = heightsOf(w, id)!;
  // From high on the valley's side the river runs down to its floor, then along it to the edge, not sideways.
  const line = downhill(hs, -1200, 1100, 0);
  const hEnd = heightAt(hs, line[line.length - 2], line[line.length - 1]);
  assert.ok(hEnd < hs.min + 10, `ends on the floor: ${hEnd.toFixed(1)} (floor ${hs.min.toFixed(1)})`);
  assert.ok(Math.abs(Math.abs(line[line.length - 2]) - 2000) < 20 || Math.abs(Math.abs(line[line.length - 1]) - 1500) < 20, 'at the edge');
  // A picture with a flat top (a mesa): one spot height for it, not dozens.
  const W = 64, H = 48, grey = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) grey[y * W + x] = Math.min(1, Math.max(0, 1.6 - Math.hypot(x - 32, y - 24) / 10));
  heightsFromPicture(w, id, grey, W, H, 0, 200);
  const p = heightsOf(w, id)!;
  const tops = spotHeights(p, Math.max(4, Math.min(p.cols, p.rows) / 12)).filter((t) => t.h > 190);
  assert.equal(tops.length, 1, `tops on the mesa: ${tops.length}`);
});

test('roads, houses along them, a block filled, woods kept off roads and water', () => {
  const w = fresh();
  const id = town(w, false);
  const grid = streetGrid([-500, -300], [500, 300], 100, 0);
  assert.ok(grid.length >= 10 && grid.every((g) => g.kind === 'road'));
  addThings(w, id, [{ kind: 'road', geom: [-1000, 0, 1000, 0], props: { cls: 'road', width: 8 } }]);
  const road = thingsOf(w, id)[0];
  const houses = housesAlong(w, id, road.geom, { roadWidth: 8, frontage: 9, depth: 11, gap: 3, setback: 3, sides: 'both', seed: 1, skipId: road.id });
  assert.ok(houses.length > 200, `${houses.length} houses along 2 km, both sides`);
  // None of them on the road.
  for (const h of houses) for (let i = 1; i < h.geom.length; i += 2) assert.ok(Math.abs(h.geom[i]) >= 4 - 0.01, 'off the road');
  const block = fillBlock(w, id, [-200, 50, 200, 50, 200, 250, -200, 250], { frontage: 10, depth: 12, gap: 2, seed: 3 });
  assert.ok(block.length > 20);
  assert.deepEqual(snapToRoad(w, id, 10, 3, 10)!.map(Math.round), [10, 0], 'a click near a road snaps onto it');
  // A river widens from source to mouth; a wood is not planted in it or on the road.
  addThings(w, id, [{ kind: 'river', geom: [0, -1000, 0, 1000], props: { source: 2, mouth: 30 } }, { kind: 'area', geom: [-300, -300, 300, -300, 300, 300, -300, 300], props: { cover: 'wood', spacing: 8 } }]);
  const river = thingsOf(w, id).find((t) => t.kind === 'river')!;
  const out = riverOutline(river);
  assert.ok(out.length > 8);
  const water = waterIndex(w, id);
  assert.ok(isWaterAt(water, 0, 900) && !isWaterAt(water, 100, 900));
  const wood = thingsOf(w, id).find((t) => t.kind === 'area')!;
  const trees = scatterInArea(w, id, wood, 8, water);
  assert.ok(trees.length / 3 > 1000, `${trees.length / 3} trees`);
  for (let i = 0; i < trees.length; i += 3) {
    assert.ok(Math.abs(trees[i]) > 1, 'not in the river');
    assert.ok(Math.abs(trees[i + 1]) > 4, 'not on the road');
  }
});

test('GeoJSON of a flat map is in plan metres, its things included', () => {
  const w = fresh();
  const id = town(w, false);
  addThings(w, id, [{ kind: 'road', name: 'High Street', geom: [-1000, 0, 1000, 0], props: { cls: 'main' } }, { kind: 'building', geom: [0, 10, 10, 10, 10, 20, 0, 20], props: { cls: 'house' } }, { kind: 'symbol', geom: [50, 50], props: { sym: 'religious-christian' } }]);
  const gj = mapGeoJSON(w, new Engine(w), id, { day: 0, ms: 0 } as never) as { crs?: unknown; features: Array<{ geometry: { type: string; coordinates: unknown }; properties: Record<string, unknown> }> };
  const road = gj.features.find((f) => f.properties.name === 'High Street')!;
  assert.equal(road.geometry.type, 'LineString');
  assert.deepEqual(road.geometry.coordinates, [[-1000, 0], [1000, 0]]);
  assert.equal(road.properties.layer, 'Roads and streets');
  assert.ok(gj.features.some((f) => f.geometry.type === 'Polygon' && f.properties.kind === 'building'));
  assert.ok(gj.features.some((f) => f.geometry.type === 'Point' && f.properties.symbol === 'religious-christian'));
});

test('the starter symbols: some 220 free ones, each drawn by paths', () => {
  assert.ok(SYMBOLS.length >= 200, `${SYMBOLS.length}`);
  for (const s of SYMBOLS) assert.ok(symbolPaths(s.id).length > 0, s.id);
  assert.ok(SYMBOLS.every((s) => s.source === 'Maki' || s.source === 'Temaki'));
});

test('a click in a block of streets finds the block; its houses face all four streets and touch nothing (D385)', () => {
  const w = fresh();
  const id = town(w, false);
  addThings(w, id, streetGrid([-250, 200], [150, 450], 70, 0, 'street'));
  // A block of the grid: 400 m by 250 m in 6 × 4 blocks of 66.7 × 62.5 m.
  const ring = blockAt(w, id, -83, 294)!;
  assert.ok(ring, 'a block');
  const xs = ring.filter((_, i) => i % 2 === 0), ys = ring.filter((_, i) => i % 2 === 1);
  assert.ok(Math.min(...xs) > -117 && Math.max(...xs) < -50 && Math.min(...ys) > 262 && Math.max(...ys) < 325, 'inside its four streets');
  assert.ok(ringArea(ring) > 2500, `${Math.round(ringArea(ring))} m²`);
  assert.equal(blockAt(w, id, -83, 600), null, 'open land is no block');
  assert.equal(blockAt(w, id, -117, 294), null, 'on a street');
  const houses = fillBlock(w, id, ring, { frontage: 9, depth: 11, gap: 3, seed: 5 });
  const mid = (g: number[]) => [(g[0] + g[4]) / 2, (g[1] + g[5]) / 2];
  const sides = { w: 0, e: 0, s: 0, n: 0 };
  for (const h of houses) {
    const [x, y] = mid(h.geom);
    const d = { w: x - Math.min(...xs), e: Math.max(...xs) - x, s: y - Math.min(...ys), n: Math.max(...ys) - y };
    const k = (Object.keys(d) as Array<keyof typeof d>).sort((a, b) => d[a] - d[b])[0];
    sides[k]++;
  }
  assert.ok(sides.w && sides.e && sides.s && sides.n, `houses on every side: ${JSON.stringify(sides)}`);
  for (let i = 0; i < houses.length; i++) for (let j = i + 1; j < houses.length; j++) assert.ok(!ringsOverlap(houses[i].geom, houses[j].geom), 'no two touch');
  // Two squares 1 m apart: apart; with half a metre's gap asked: still apart; with 2 m asked: too close.
  const sq = (x: number) => [x, 0, x + 10, 0, x + 10, 10, x, 10];
  assert.ok(!ringsOverlap(sq(0), sq(11)) && !ringsOverlap(sq(0), sq(11), 0.5) && ringsOverlap(sq(0), sq(11), 2) && ringsOverlap(sq(0), sq(5)));
});

test('the sheet: the whole map with its paper in view; a picture lined up by two points (D386)', () => {
  const w = fresh();
  const id = town(w, false);
  // 6 × 3 km: without its sheet, the rectangle; with it, 420 m of paper at the sides, 672 m above, 546 m below.
  const f0 = flatOf(w.get('map_space', id))!;
  assert.deepEqual(sheetBox(f0), [-3000, -1500, 3000, 1500]);
  setFlat(w, id, { sheet: { on: true } });
  const f = flatOf(w.get('map_space', id))!, R = radiusOf(w.get('map_space', id));
  assert.deepEqual(sheetBox(f).map(Math.round), [-3420, -2046, 3420, 2172]);
  // The whole of it in a 1,916 × 1,118 view: its middle 63 m north of the map's; it fits, the tighter way by 90 %.
  const fit = flatFit(f, R, 1916, 1118), [, my] = planOf(fit.lon, fit.lat, R);
  assert.ok(Math.abs(my - 63) < 1, `${my}`);
  const a = (1916 * 0.96) / (2 * Math.tan((5 * Math.PI) / 180)) * 2 ** fit.zoom / R;
  // (Within a hair: the hidden sphere's radius is the map's own, rounded, so zoom 0 is near the map's width, D381.)
  assert.ok(Math.abs(a * 4218 / (0.9 * 1118) - 1) < 0.005, `the sheet's height in 90 % of the view: ${a * 4218}`);
  assert.ok(a * 6840 < 0.94 * 1916, 'and its width in the view');
  // Two points of a picture to two places: moved, twice as large, turned a quarter clockwise.
  const n = lineUp({ x: 0, y: 0, w: 100, h: 50, rot: 0 }, [-50, 0], [50, 0], [1000, 100], [1000, -100])!;
  assert.deepEqual([n.x, n.y, n.w, n.h, n.rot].map((v) => Math.round(v * 1000) / 1000), [1000, 0, 200, 100, 90]);
  assert.equal(lineUp({ x: 0, y: 0, w: 1, h: 1, rot: 0 }, [0, 0], [0, 0], [1, 1], [2, 2]), null);
});

test('(D620) contours on a map in feet: at round feet, the one set kept as it is', () => {
  const hs = { min: 30, max: 65 };
  assert.equal(contourIntervalOf({ interval: 0, sea: 0 }, hs), 5, 'metres: every 5 m');
  const ft = contourIntervalOf({ interval: 0, sea: 0 }, hs, 0.3048);
  assert.ok(Math.abs(ft / 0.3048 - 10) < 1e-9, `feet: every 10 ft (${ft} m)`);
  assert.equal(contourIntervalOf({ interval: 3.048, sea: 0 }, hs, 0.3048), 3.048, 'an interval set is kept');
});
