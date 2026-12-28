// The look of towns (D8050 to D8053): what a building looks like from above, how built a square kilometre is, which maps
// get the drawing, and what of a map is gone through when it is drawn, dragged or seen from far.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, addThings, flatOf, radiusOf, flatFit, setFlatView, thingsIn, updateThing } from '../src/domain/flat.ts';
import { chunksOf, headOf, builtOf, builtFrom, chunkFar, mainsOf, wholeIn } from '../src/domain/flat-chunks.ts';
import { BUILT_N, packBuilt, unpackBuilt } from '../src/domain/flat-built.ts';
import { lotOf, footOf, isSlab, guessHeight, roofFormOf, townRoof, sweepOf, insideOf, insetBy, hullOf, squaredBox, TOWN_VERSION, type Foot } from '../src/domain/flat-town-look.ts';
import { buildingClass, ringArea } from '../src/domain/flat-things.ts';
import { makeView, flatCamera } from '../src/render-engine/camera.ts';
import { FlatPainter, planXform } from '../src/render-engine/flat-draw.ts';
import { TownPainter, townStyle, rgbOf, drawSpecks } from '../src/render-engine/flat-town-draw.ts';
import { PALETTES } from '../src/render-engine/flat-draw.ts';
import { setPaintRegion } from '../src/render-engine/blocks.ts';

const box = (x: number, y: number, w: number, d: number, ang = 0): number[] => { const c = Math.cos(ang), s = Math.sin(ang); return [[-w, -d], [w, -d], [w, d], [-w, d]].flatMap(([u, v]) => [x + (u * c - v * s) / 2, y + (u * s + v * c) / 2]); };
const area = (g: number[]) => ringArea(g);
const near = (a: number, b: number, by: number, why = '') => assert.ok(Math.abs(a - b) <= by, `${why} ${a} is not within ${by} of ${b}`);

test('a building draws the same lot every time, and its neighbours others', () => {
  assert.equal(lotOf('0:0#17', 3), lotOf('0:0#17', 3));
  const n = 4000, bins = new Array(10).fill(0);
  for (let i = 0; i < n; i++) bins[Math.floor(lotOf(`3:-4#${i}`, 1) * 10)]++;
  for (const b of bins) near(b, n / 10, n / 40, 'evenly drawn:');
  let same = 0;
  for (let i = 0; i < n; i++) if (Math.abs(lotOf(`3:-4#${i}`) - lotOf(`3:-4#${i + 1}`)) < 0.1) same++;
  assert.ok(same / n < 0.25, `the next building's lot is its own (${same} of ${n} near)`);
});

test('an outline: its area, its length and breadth however it is turned, either way round', () => {
  for (const ang of [0, 0.4, 1.9, -2.6]) for (const back of [false, true]) {
    let g = box(1200, -300, 24, 9, ang);
    if (back) g = [6, 4, 2, 0].flatMap((i) => [g[i], g[i + 1]]);
    const f = footOf(g);
    near(f.area, 216, 1e-6); near(f.long, 24, 1e-6); near(f.short, 9, 1e-6);
    near(Math.abs(f.ux * Math.cos(ang) + f.uy * Math.sin(ang)), 1, 1e-6, 'its length runs along the street:');
    assert.equal(f.turn, back ? -1 : 1);
  }
});

test('roofs by kind and size: towers, slabs and sheds flat, houses and rows ridged', () => {
  const form = (cls: string, w: number, d: number, h: number, lot = 0.5) => roofFormOf(buildingClass(cls), footOf(box(0, 0, w, d)), h, lot).form;
  assert.equal(form('hall', 40, 30, 120), 'flat', 'a tower');
  assert.equal(form('hall', 4, 12, 9), 'flat', 'a narrow hall between towers');
  assert.equal(form('house', 60, 13, 20), 'flat', 'a slab');
  assert.equal(form('warehouse', 50, 30, 9), 'flat', 'a shed');
  assert.equal(form('house', 12, 14, 60), 'flat', 'a house made as high as a tower');
  for (const lot of [0.1, 0.5, 0.85, 0.95]) assert.notEqual(form('house', 5.2, 12, 8, lot), 'flat', 'a row house');
  assert.notEqual(form('house', 12, 10, 7), 'flat', 'a house on its lot');
  assert.notEqual(form('church', 34, 15, 15), 'flat');
  assert.ok(isSlab({ area: 780, long: 60, short: 13 }) && !isSlab({ area: 420, long: 30, short: 14 }));
  const L = [[0, 0], [20, 0], [20, 8], [8, 8], [8, 20], [0, 20]].flat();
  assert.equal(roofFormOf(buildingClass('house'), footOf(L), 8, 0.5).form, 'rim', 'an L slopes all round');
});

test('heights guessed for a shadow stay modest and within their kind', () => {
  const f = (w: number, d: number): Foot => footOf(box(0, 0, w, d));
  for (const lot of [0, 0.5, 0.999]) {
    const row = guessHeight(buildingClass('house'), f(5.2, 12), lot), shed = guessHeight(buildingClass('warehouse'), f(50, 30), lot), slab = guessHeight(buildingClass('house'), f(60, 13), lot);
    assert.ok(row >= 5 && row <= 10 && shed <= 11 && slab >= 15 && slab <= 27, `${row} ${shed} ${slab}`);
  }
});

test('the slopes of a roof cover its outline once, each facing its own way', () => {
  for (const ang of [0, 0.7]) for (const form of ['gable', 'hip'] as const) for (const way of ['front', 'ridge', 'across'] as const) {
    const g = box(50, 80, 12, 9, ang), f = footOf(g), r = townRoof(g, form, way, f)!;
    near(r.faces.reduce((n, q) => n + area(q), 0), f.area, 1e-6, `${form} ${way}:`);
    for (let k = 0; k < r.faces.length; k++) {
      const q = r.faces[k], cx = q.filter((_, i) => i % 2 === 0).reduce((a, b) => a + b, 0) / (q.length / 2), cy = q.filter((_, i) => i % 2).reduce((a, b) => a + b, 0) / (q.length / 2);
      near(Math.hypot(r.way[2 * k], r.way[2 * k + 1]), 1, 1e-9);
      assert.ok((cx - f.cx) * r.way[2 * k] + (cy - f.cy) * r.way[2 * k + 1] > 0, 'a slope faces out from the middle');
    }
  }
  const L = [[0, 0], [20, 0], [20, 8], [8, 8], [8, 20], [0, 20]].flat(), r = townRoof(L, 'rim', 'hip', footOf(L))!;
  assert.equal(r.faces.length, 6);
  assert.ok(r.faces.reduce((n, q) => n + area(q), 0) < area(L));
  assert.equal(townRoof(box(0, 0, 9, 9), 'flat', 'flat', footOf(box(0, 0, 9, 9))), null);
});

test('a shadow: the outline drawn out by its height, the same worked out the short way or the long', () => {
  for (const ang of [0, 0.3, 1.1, 2.2, -0.9]) for (const [dx, dy] of [[14, -14], [3, 0], [0, -9], [-6, 2]]) for (const back of [false, true]) {
    let g = box(10, 20, 18, 8, ang);
    if (back) g = [6, 4, 2, 0].flatMap((i) => [g[i], g[i + 1]]);
    const quick = sweepOf(g, dx, dy, back ? -1 : 1), slow = hullOf([...g, ...g.map((v, i) => v + (i % 2 ? dy : dx))]);
    near(area(quick), area(slow), 1e-6, `turned ${ang}, by ${dx} ${dy}:`);
    let turn = 0;
    for (let i = 0; i < quick.length; i += 2) { const j = (i + 2) % quick.length; turn += quick[i] * quick[j + 1] - quick[j] * quick[i + 1]; }
    assert.ok(turn > 0, 'its points run anticlockwise');
  }
  // What of a roof lies in it.
  const roof = box(0, 0, 10, 10), shade = box(5, 0, 10, 40);
  near(area(insideOf(roof, shade)), 50, 1e-9);
  assert.deepEqual(insideOf(roof, box(100, 0, 10, 10)), []);
  near(area(insetBy(box(0, 0, 20, 10, 0.5), 2, 1)!), 16 * 6, 1e-6);
  assert.equal(insetBy(box(0, 0, 20, 10), 6, 1), null, 'moved in too far it is no outline');
});

test('a building dragged beside a slanting street keeps the size it was drawn at (D8056)', () => {
  for (let deg = -180; deg <= 180; deg += 7.5) {
    const b = squaredBox([100, 40], [112, 50], (deg * Math.PI) / 180);
    near(b.w, 12, 1e-9); near(b.d, 10, 1e-9); near(b.x, 106, 1e-9); near(b.y, 45, 1e-9);
    assert.ok(Math.abs(b.ang) <= Math.PI / 4 + 1e-9, 'turned by the least that squares it to the street');
    near(Math.abs(Math.sin(2 * (b.ang - (deg * Math.PI) / 180))), 0, 1e-9, 'square to the street:');
  }
});

test('how built a square is: written with it as a short text, the same as worked out from its buildings', () => {
  const v = new Float32Array(BUILT_N * BUILT_N); v[5] = 0.5; v[700] = 1.4; v[4095] = 0.01;
  const t = packBuilt(v), u = unpackBuilt(t)!;
  assert.ok(t.length < 2800, `short (${t.length})`);
  assert.deepEqual([u[5], u[700], u[4095], u[6]], [8, 15, 1, 0]);
  assert.equal(packBuilt(new Float32Array(BUILT_N * BUILT_N)), '');
  assert.equal(unpackBuilt('xx'), null);

  const w = new World(); cmd.seedProject(w, 'Built');
  const id = createFlatPlan(w, { name: 'Town', width: 4000, height: 4000 }).result;
  const things = [];
  for (let y = 20; y < 480; y += 30) for (let x = 20; x < 480; x += 20) things.push({ kind: 'building' as const, props: { cls: 'house' }, geom: box(x, y, 14, 12) });
  things.push({ kind: 'building' as const, props: { cls: 'hall', height: 180 }, geom: box(800, 800, 60, 60) });
  things.push({ kind: 'road' as const, props: { cls: 'main' }, geom: [10, 500, 990, 500] }, { kind: 'road' as const, props: { cls: 'street' }, geom: [10, 600, 990, 600] });
  addThings(w, id, things, 'Town', { packed: true });
  const [r] = chunksOf(w, id), h = headOf(r), cells = builtOf(r);
  assert.equal(typeof h.b, 'string'); assert.equal(h.h, 180, 'its tallest building');
  assert.deepEqual(Object.keys(mainsOf(r)), ['main'], 'its main lines, and not its streets');
  const at = (x: number, y: number) => cells[Math.floor(y / (1000 / BUILT_N)) * BUILT_N + Math.floor(x / (1000 / BUILT_N))];
  assert.ok(at(800, 800) === 15 && at(250, 250) > 1 && at(250, 250) < 12 && at(700, 200) === 0, `${at(800, 800)} ${at(250, 250)} ${at(700, 200)}`);
  // Worked out from its buildings, as for a square written before D8053: the same but for a step here and there.
  const from = builtFrom(chunkFar(r).specks, r.i, r.j);
  let off = 0; for (let i = 0; i < cells.length; i++) off = Math.max(off, Math.abs(cells[i] - from[i]));
  assert.ok(off <= 1, `at most a step apart (${off})`);
  assert.ok(wholeIn(r, null) && wholeIn(r, 1200));
});

test('new maps get the town drawing; a map kept before has the one it had, until the user picks it', () => {
  const w = new World(); cmd.seedProject(w, 'Kept');
  const id = createFlatPlan(w, { name: 'New', width: 4000, height: 4000 }).result;
  assert.equal(flatOf(w.get('map_space', id)!)!.town, TOWN_VERSION);
  assert.equal(flatOf(w.get('map_space', id)!)!.townLook, 'roofs');
  // (As a map written before: no word of it in its settings.)
  const old = { settings: JSON.stringify({ flat: { width: 4000, height: 4000, unit: 'm', look: 'topographic', close: 2 } }), kind: 'plane' } as never;
  assert.equal(flatOf(old)!.town, 0);
  setFlatView(w, id, { town: 0 });
  assert.equal(flatOf(w.get('map_space', id)!)!.town, 0);
  setFlatView(w, id, { town: TOWN_VERSION, townLook: 'plan' });
  assert.deepEqual([flatOf(w.get('map_space', id)!)!.town, flatOf(w.get('map_space', id)!)!.townLook], [TOWN_VERSION, 'plan']);
});

// ------------------------------------------------------------------------------------------------ drawn

/** A canvas that notes the shapes filled, by their boxes; its paths are stand-ins of the browser's. */
class Shapes { rings: number[][] = []; moveTo(x: number, y: number) { this.rings.push([x, y]); } lineTo(x: number, y: number) { this.rings[this.rings.length - 1].push(x, y); } closePath() {} arc() {} rect() {} }
function noting(W: number, H: number) {
  const filled: Array<{ box: number[]; colour: string }> = [], pictures: number[][] = [];
  let path = new Shapes(), fillStyle = '';
  const note = (p: Shapes) => { for (const r of p.rings) { const xs = r.filter((_, i) => i % 2 === 0), ys = r.filter((_, i) => i % 2); filled.push({ box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], colour: fillStyle }); } };
  const own: Record<string, unknown> = {
    canvas: { width: W, height: H }, globalAlpha: 1,
    getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
    beginPath: () => { path = new Shapes(); }, moveTo: (x: number, y: number) => path.moveTo(x, y), lineTo: (x: number, y: number) => path.lineTo(x, y),
    fill: (p?: Shapes) => note(p ?? path), drawImage: (_: unknown, ...a: number[]) => { pictures.push(a); },
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
  };
  const c = new Proxy(own, { get: (o, k: string) => (k === 'fillStyle' ? fillStyle : k in o ? o[k] : () => undefined), set: (o, k: string, v) => { if (k === 'fillStyle') fillStyle = String(v); else o[k] = v; return true; } }) as unknown as CanvasRenderingContext2D;
  return { c, filled, pictures };
}
async function drawn<T>(fn: (made: () => number) => T | Promise<T>): Promise<T> {
  const g = globalThis as { OffscreenCanvas?: unknown; Path2D?: unknown }, had = [g.OffscreenCanvas, g.Path2D];
  let n = 0;
  g.Path2D = Shapes;
  g.OffscreenCanvas = class { width: number; height: number; constructor(W: number, H: number) { this.width = W; this.height = H; if (W === 256) n++; } getContext() { return noting(this.width, this.height).c; } };
  try { return await fn(() => n); } finally { [g.OffscreenCanvas, g.Path2D] = had; }
}
function town(packed: boolean) {
  const w = new World(); cmd.seedProject(w, 'Town');
  const id = createFlatPlan(w, { name: 'Town', width: 12000, height: 10000 }).result, houses = [];
  for (let y = -4800; y < 4800; y += 80) for (let x = -5800; x < 5800; x += 40) houses.push({ kind: 'building' as const, props: { cls: 'house' }, geom: box(x + 12, y + 12, 24, 20, 0.2) });
  addThings(w, id, houses, 'Houses', { packed });
  const sp = w.get('map_space', id)!, f = flatOf(sp)!, R = radiusOf(sp), fit = flatFit(f, R, 800, 600);
  return { w, id, R, f, at: (mpp: number, W = 800, H = 600) => { const view = makeView({ ...flatCamera(), ...fit, zoom: fit.zoom }, W, H), a = planXform(view, R).a; return makeView({ ...flatCamera(), ...fit, zoom: fit.zoom + Math.log2(1 / mpp / a) }, W, H); } };
}
const passes = new Set(['flat-roads', 'flat-buildings']);

for (const packed of [false, true]) test(`a strip of a town ahead of the view holds its buildings, and only they are drawn (${packed ? 'by the square' : 'kept singly'})`, () => drawn(() => {
  const { w, id, at } = town(packed), painter = new FlatPainter(), view = at(4);
  const all = noting(800, 600); painter.overShapes(all.c, view, w, id, passes);
  assert.ok(all.filled.length > 1000, `the view holds many (${all.filled.length})`);
  const ahead = noting(1100, 900);
  setPaintRegion([[820, 0, 120, 600]]);
  try { painter.overShapes(ahead.c, view, w, id, passes); } finally { setPaintRegion(null); }
  assert.ok(ahead.filled.length > 100 && ahead.filled.length < all.filled.length / 3, `${ahead.filled.length} of ${all.filled.length}`);
  assert.ok(ahead.filled.some((r) => r.box[0] > 900 && r.box[0] < 930), 'also those far beyond the view');
  assert.ok(ahead.filled.every((r) => r.box[2] >= 820 - 70 && r.box[0] <= 940 + 70), 'and none from elsewhere');
}));

test('a high building outside the view throws its shadow into it, towards the south-east; none on the plan', () => drawn(() => {
  const w = new World(); cmd.seedProject(w, 'Shadow');
  const id = createFlatPlan(w, { name: 'Shadow', width: 6000, height: 6000 }).result;
  // (Up and to the left of the middle: at 1 m a pixel, 60 m beyond the view's upper edge and margin.)
  addThings(w, id, [{ kind: 'building', props: { cls: 'hall', height: 300 }, geom: box(0, 430, 40, 40) }], 'Tower', { packed: true });
  const sp = w.get('map_space', id)!, R = radiusOf(sp), fit = flatFit(flatOf(sp)!, R, 800, 600), v0 = makeView({ ...flatCamera(), ...fit }, 800, 600), view = makeView({ ...flatCamera(), ...fit, zoom: fit.zoom + Math.log2(1 / planXform(v0, R).a) }, 800, 600);
  const seen = (look: 'roofs' | 'plan') => { setFlatView(w, id, { townLook: look }); const n = noting(800, 600), p = new FlatPainter(); (globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas = undefined; p.overShapes(n.c, view, w, id, passes); return n.filled; };
  const roofs = seen('roofs');
  assert.ok(roofs.some((r) => r.box[3] > 0 && r.box[2] > 460), `its shadow reaches in (${JSON.stringify(roofs)})`);
  assert.equal(seen('plan').length, 0);
}));

test('from far a town is a few pictures of how built it is, made again when a building kept singly changes', () => drawn(async (made) => {
  for (const packed of [true, false]) {
    const { w, id, at } = town(packed), view = at(16, 640, 480), p = new FlatPainter(), n0 = made();
    const settle = async () => { p.overShapes(noting(640, 480).c, view, w, id, passes); for (let k = 0; k < 2000 && p.lastCity.pending; k++) await new Promise((ok) => setTimeout(ok, 2)); const n = noting(640, 480); p.overShapes(n.c, view, w, id, passes); return n; };
    const first = await settle(), n = made() - n0;
    assert.equal(first.filled.length, 0, 'no building is drawn on the map itself');
    assert.ok(first.pictures.length >= 12 && n >= 12 && n < 80, `${n} pictures made, ${first.pictures.length} laid`);
    await settle();
    assert.equal(made() - n0, n, 'drawn again, nothing more is made');
    const t = thingsIn(w, id, [-100, -100, 100, 100]).find((q) => q.kind === 'building')!;
    updateThing(w, t.id, { props: { ...t.props, height: 90 } });
    await settle();
    const again = made() - n0 - n;
    assert.ok(again >= 1 && again <= 4, `only those round it are made again (${again})`);
  }
}));

test('from 5 to 8 m a pixel every building of a far picture is drawn at its size, the high ones with a shadow', () => drawn(() => {
  const st = townStyle(PALETTES.topographic, 'roofs'), rects: number[][] = [], n = noting(256, 256), a = 0.256, x = { a, e: 0, f: 256, R: 1 };
  (n.c as unknown as { fillRect: unknown }).fillRect = (...r: number[]) => { rects.push(r); };
  // Rows of houses 6 by 10 m, one of a metre, a tower 90 m high, one house outside the picture.
  const at: number[] = []; for (let i = 0; i < 100; i++) at.push(20 + 8 * i, 500, 6, 10);
  drawSpecks(n.c, [{ layer: 'b', props: { cls: 'house', height: 7 }, at: Float32Array.from([...at, 50, 50, 1, 1, -200, 500, 6, 10]) }, { layer: 'b', props: { cls: 'hall', height: 90 }, at: Float32Array.of(500, 800, 40, 40) }], st, x, [0, 0, 1000, 1000], [0.44, -0.44]);
  assert.equal(rects.length, 102, 'each building in the picture once, the one outside it not');
  const near = (r: number[], w: number[]) => r.every((v, i) => Math.abs(v - w[i]) < 0.01);
  assert.ok(near(rects.find((r) => r[2] > 5)!, [480 * a, 256 - 820 * a, 40 * a, 40 * a]), 'the tower at its place and size');
  assert.ok(rects.every((r) => r[2] >= 1.29 && r[3] >= 1.29), 'the smallest enlarged, none dropped');
  assert.equal(n.pictures.length, 1, 'the shadows laid on once');
  // (On the plan: no shadows.)
  const p = noting(256, 256); (p.c as unknown as { fillRect: unknown }).fillRect = () => undefined;
  drawSpecks(p.c, [{ layer: 'b', props: { cls: 'hall', height: 90 }, at: Float32Array.of(500, 800, 40, 40) }], townStyle(PALETTES.topographic, 'plan'), x, [0, 0, 1000, 1000], [0.44, -0.44]);
  assert.equal(p.pictures.length, 0);
}));

test('with the heights seen, a town keeps the heights\' colours from any distance', () => drawn(async () => {
  const { w, id, at } = town(false), p = new FlatPainter(), t = thingsIn(w, id, [-100, -100, 100, 100]).find((q) => q.kind === 'building')!;
  updateThing(w, t.id, { props: { ...t.props, height: 90 } });
  const colours = () => { const n = noting(640, 480); p.overShapes(n.c, at(16, 640, 480), w, id, passes); return new Set(n.filled.map((r) => r.colour)); };
  assert.equal(colours().size, 0, 'how built it is, as pictures');
  setFlatView(w, id, { heights: true });
  assert.ok(colours().size > 2, 'its buildings, in colours');
}));

test('no two alike, none loud: the tones of a row of houses are many and near each other', () => {
  const st = townStyle(PALETTES.topographic, 'roofs'), p = new TownPainter(), seen = new Set<string>();
  p.begin(0, st);
  let least = 255, most = 0;
  for (let i = 0; i < 60; i++) {
    const c = p.colourOf({ id: `1:1#${i}`, layer: 'b', kind: 'building', name: '', props: { cls: 'house' }, geom: box(i * 6, 0, 5.2, 12), seq: i }, PALETTES.topographic, 'roofs'), [r, g, b] = rgbOf(c), l = 0.3 * r + 0.59 * g + 0.11 * b;
    seen.add(c); least = Math.min(least, l); most = Math.max(most, l);
  }
  assert.ok(seen.size >= 8, `${seen.size} tones`);
  assert.ok(most - least < 60, `from ${least.toFixed(0)} to ${most.toFixed(0)}`);
  // A building given a colour by hand keeps it.
  assert.equal(p.colourOf({ id: 'x', layer: 'b', kind: 'building', name: '', props: { cls: 'house', colour: '#3366cc' }, geom: box(0, 0, 9, 9), seq: 1 }, PALETTES.topographic, 'roofs'), '#3366cc');
});
