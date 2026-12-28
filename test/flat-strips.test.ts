// A flat map dragged (D428): the strips its kept picture lacks are drawn from the things of the strips themselves,
// the room ahead of the view included, and not from every thing in view.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, addThings, flatOf, radiusOf, flatFit, setFlatView } from '../src/domain/flat.ts';
import { makeView, flatCamera } from '../src/render-engine/camera.ts';
import { FlatPainter, planXform } from '../src/render-engine/flat-draw.ts';
import { setPaintRegion } from '../src/render-engine/blocks.ts';

/** A canvas that only notes the rectangles filled (houses seen from afar are drawn as rectangles) and the cuts made. */
function noting(W: number, H: number, shift: [number, number] = [0, 0]) {
  const rects: number[][] = [], cuts: number[][] = [];
  let path: number[] = [];
  const own: Record<string, unknown> = {
    canvas: { width: W, height: H },
    getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: shift[0], f: shift[1] }),
    fillRect: (x: number, y: number, w: number, h: number) => { rects.push([x, y, w, h]); },
    beginPath: () => { path = []; },
    moveTo: (x: number, y: number) => { path.push(x, y); },
    lineTo: (x: number, y: number) => { path.push(x, y); },
    rect: () => { path = []; },
    clip: () => { if (path.length) cuts.push(path); },
  };
  const c = new Proxy(own, { get: (o, k: string) => (k in o ? o[k] : () => undefined), set: () => true }) as unknown as CanvasRenderingContext2D;
  return { c, rects, cuts };
}

function town(packed: boolean) {
  const w = new World(); cmd.seedProject(w, 'Strips');
  const id = createFlatPlan(w, { name: 'Town', width: 12000, height: 10000 }).result;
  // (The drawing of maps made before D8050, whose houses are rectangles; the town drawing's strips: flat-town-look.test.ts.)
  setFlatView(w, id, { town: 0 });
  const houses = [];
  for (let y = -4800; y < 4800; y += 40) for (let x = -5800; x < 5800; x += 40) houses.push({ kind: 'building' as const, props: { cls: 'house' }, geom: [x, y, x + 24, y, x + 24, y + 24, x, y + 24] });
  addThings(w, id, houses, 'Houses', { packed });
  const sp = w.get('map_space', id)!, f = flatOf(sp)!, R = radiusOf(sp);
  // (The middle of the town, 4 m to a pixel: houses are blocks drawn as rectangles.)
  const fit = flatFit(f, R, 800, 600), view = makeView({ ...flatCamera(), ...fit, zoom: fit.zoom + 2 }, 800, 600);
  return { w, id, view, x: planXform(view, R), n: houses.length };
}

for (const packed of [false, true]) test(`a strip ahead of the view holds its houses, and only they are gone through (${packed ? 'a city by the square' : 'houses kept singly'})`, () => {
  const { w, id, view, x } = town(packed);
  const passes = new Set(['flat-buildings']);
  const painter = new FlatPainter();
  assert.ok(1 / x.a > 1.5 && 1 / x.a < 6, `houses as blocks (${(1 / x.a).toFixed(2)} m a pixel)`);
  // The whole view: every house in it.
  const all = noting(800, 600);
  painter.overShapes(all.c, view, w, id, passes);
  assert.ok(all.rects.length > 1500, `the view holds many houses (${all.rects.length})`);
  assert.ok(all.rects.every((r) => r[0] + r[2] >= -61 && r[0] <= 861), 'none far outside it');
  // A strip in the room ahead: from 20 to 140 pixels right of the view (the kept picture has such room around it).
  const ahead = noting(1100, 900);
  setPaintRegion([[820, 0, 120, 600]]);
  try { painter.overShapes(ahead.c, view, w, id, passes); } finally { setPaintRegion(null); }
  assert.ok(ahead.rects.length > 100, `the strip holds houses (${ahead.rects.length})`);
  assert.ok(ahead.rects.some((r) => r[0] > 900 && r[0] < 930), 'also those more than 60 pixels beyond the view (they were missing)');
  assert.ok(ahead.rects.every((r) => r[0] + r[2] >= 820 - 61 && r[0] <= 940 + 61), 'and none from elsewhere in the view');
  assert.ok(ahead.rects.length < all.rects.length / 3, 'far fewer than the whole view');
  // Two strips (the map dragged aslant): each cut at its own edges, each from its own houses.
  const two = noting(1100, 900);
  setPaintRegion([[800, 0, 100, 700], [0, 600, 800, 100]]);
  try { painter.overShapes(two.c, view, w, id, passes); } finally { setPaintRegion(null); }
  assert.equal(two.cuts.length, 2, 'two cuts');
  assert.deepEqual(two.cuts[0], [800, 0, 900, 0, 900, 700, 800, 700]);
  assert.ok(two.rects.some((r) => r[0] > 840 && r[1] < 300) && two.rects.some((r) => r[1] > 640 && r[0] < 300), 'houses of both');
  assert.ok(!two.rects.some((r) => r[0] + r[2] < 700 && r[1] + r[3] < 500), 'none of the middle of the view');
  // The kept picture stands elsewhere in its buffer: the strip is found through the canvas's own placing.
  const moved = noting(1100, 900, [150, 150]);
  setPaintRegion([[970, 150, 120, 600]]);
  try { painter.overShapes(moved.c, view, w, id, passes); } finally { setPaintRegion(null); }
  assert.equal(moved.rects.length, ahead.rects.length, 'the same strip, the same houses');
});

test('a small picture of the working view takes a city from far pictures, made a few at a time (D429)', async () => {
  const { w, id, n } = town(true);
  const sp = w.get('map_space', id)!, f = flatOf(sp)!, R = radiusOf(sp);
  const view = makeView({ ...flatCamera(), ...flatFit(f, R, 640, 360) }, 640, 360);
  const passes = new Set(['flat-buildings']);
  // (Node has no canvas: far pictures are made on stand-ins.)
  const g = globalThis as { OffscreenCanvas?: unknown };
  const had = g.OffscreenCanvas;
  let pictures = 0;
  g.OffscreenCanvas = class { width: number; height: number; constructor(W: number, H: number) { this.width = W; this.height = H; pictures++; } getContext() { return noting(this.width, this.height).c; } };
  try {
    // An export draws every house itself.
    const exact = new FlatPainter();
    exact.mediaChannel = 'export';
    exact.overShapes(noting(640, 360).c, view, w, id, passes);
    assert.equal(exact.lastCity.mode, 'exact');
    assert.equal(pictures, 0);
    // The small picture: drawn as an export is, but from far pictures, which come in steps.
    const small = new FlatPainter();
    small.mediaChannel = 'export';
    small.sketch = true;
    const first = noting(640, 360);
    small.overShapes(first.c, view, w, id, passes);
    assert.equal(small.lastCity.mode, 'far');
    assert.equal(first.rects.length, 0, 'no house is drawn on the picture itself');
    for (let k = 0; k < 2000 && small.lastCity.pending; k++) await new Promise((done) => setTimeout(done, 2));
    assert.equal(small.lastCity.pending, 0, 'all of them come');
    assert.ok(pictures >= 12 && pictures <= 169, `some dozens of far pictures for ${n} houses (${pictures})`);
    // Drawn again, nothing more is made.
    const before = pictures;
    small.overShapes(noting(640, 360).c, view, w, id, passes);
    assert.equal(pictures, before);
    assert.equal(small.lastCity.pending, 0);
  } finally { g.OffscreenCanvas = had; }
});
