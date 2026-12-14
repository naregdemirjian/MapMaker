// Freehand strokes over borders that are already there: the territory brush must accept them and
// paint exactly what was drawn, whatever zoom the earlier borders were drawn at. (Before this was
// fixed, about one stroke in twelve crossing an existing border was refused as "crosses or folds
// back on itself", and far more once borders drawn at different zooms met.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { Engine } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { makeView, screenToLonLat, defaultStarCamera, defaultCamera, radiansPerPixel, type View } from '../src/render-engine/camera.ts';
import { processLasso, type Pt } from '../src/render-engine/stroke.ts';
import { lonLatToVec, type Vec3 } from '../src/geo-kernel/vec.ts';
import { TooSmallError } from '../src/geo-kernel/arrangement.ts';
import { NEG_INF, gregorian } from '../src/core-time/index.ts';
import { rng } from './helpers.ts';

const W = 1040, H = 712;
const T = gregorian.fromCivil({ year: 2000 });
const BASE = { kind: 'correct' as const, t: NEG_INF };

function inPoly(p: Pt, poly: Pt[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

function distPoly(p: Pt, poly: Pt[]): number {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l2 = dx * dx + dy * dy;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
    best = Math.min(best, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy));
  }
  return best;
}

function toRings(view: View, loops: Pt[][]): Vec3[][] | null {
  const out: Vec3[][] = [];
  for (const l of loops) {
    const ring: Vec3[] = [];
    for (const p of l) {
      const ll = screenToLonLat(view, p[0], p[1]);
      if (!ll) return null;
      ring.push(lonLatToVec(ll[0], ll[1]));
    }
    out.push(ring);
  }
  return out;
}

function setUp(kind: 'star' | 'planet') {
  const world = new World();
  const earth = cmd.seedProject(world, 'Strokes').result.spaceId;
  const spaceId = kind === 'star' ? cmd.createStarMap(world, 'Stars').result : earth;
  const layerId = world.all('layer').find((l) => l.space_id === spaceId)!.id;
  const engine = new Engine(world);
  const owners = ['A', 'B', 'C', 'D', 'E'].map((n) => cmd.createEntity(world, { type_id: 'polity', name: n }).result);
  const camera = kind === 'star' ? defaultStarCamera() : { ...defaultCamera(), lon: 12, lat: 31 };
  return { world, engine, spaceId, layerId, owners, camera };
}

/** A hand-drawn loop in screen pixels: a wobbly blob, a thin sliver, a small dot, or one hugging the last stroke. */
function drawLoop(r: ReturnType<typeof rng>, last: Pt[] | null): Pt[] {
  const mode = r.pick(['blob', 'blob', 'wobbly', 'thin', 'small', 'hug', 'hug']);
  const cx = W / 2 + r.float(-160, 160), cy = H / 2 + r.float(-120, 120);
  let raw: Pt[] = [];
  if (mode === 'hug' && last) {
    const off = r.float(-7, 7), sx = r.float(-40, 40), sy = r.float(-40, 40), f = r.float(0.3, 0.9), n = last.length;
    raw = last.map(([x, y], i) => {
      if (i / n < f) return [x + off * Math.sin(i / 9), y + off * Math.cos(i / 7)] as Pt;
      const bulge = Math.sin((Math.PI * (i / n - f)) / (1 - f));
      return [x + sx * bulge, y + sy * bulge] as Pt;
    });
  } else {
    const rx = mode === 'small' ? r.float(8, 22) : mode === 'thin' ? r.float(60, 160) : r.float(35, 150);
    const ry = mode === 'small' ? r.float(8, 22) : mode === 'thin' ? r.float(5, 14) : r.float(35, 150);
    const rot = r.float(0, Math.PI);
    const h = mode === 'wobbly' ? [r.float(0, 0.25), r.float(0, 0.2), r.float(0, 0.15), r.float(0, 0.1)] : [r.float(0, 0.08), r.float(0, 0.05), 0, 0];
    const ph = [r.float(0, 6), r.float(0, 6), r.float(0, 6), r.float(0, 6)];
    const n = Math.max(24, Math.round((rx + ry) * 1.2));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const wob = 1 + h[0] * Math.sin(3 * a + ph[0]) + h[1] * Math.sin(5 * a + ph[1]) + h[2] * Math.sin(8 * a + ph[2]) + h[3] * Math.sin(13 * a + ph[3]);
      const x = rx * wob * Math.cos(a), y = ry * wob * Math.sin(a);
      raw.push([Math.round(cx + x * Math.cos(rot) - y * Math.sin(rot) + r.float(-0.8, 0.8)), Math.round(cy + x * Math.sin(rot) + y * Math.cos(rot) + r.float(-0.8, 0.8))]);
    }
  }
  return raw.filter(([x, y]) => x > 5 && y > 5 && x < W - 5 && y < H - 5);
}

for (const kind of ['star', 'planet'] as const) {
  test(`freehand strokes across existing borders are accepted and paint exactly what was drawn (${kind} map)`, () => {
    let strokes = 0, tooSmall = 0, samples = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const r = rng(seed * 104729 + (kind === 'star' ? 1 : 2));
      const { world, engine, spaceId, layerId, owners, camera } = setUp(kind);
      let last: Pt[] | null = null;
      for (let k = 0; k < 24; k++) {
        // Earlier borders are met at the zoom they were drawn at and at much coarser ones.
        const view = makeView({ ...camera, zoom: camera.zoom + r.pick([0, 0, 0, 1.5, 3, 5]) }, W, H);
        const snap = Math.max(5e-9, 4 * radiansPerPixel(view));
        const raw = drawLoop(r, last);
        if (raw.length < 8) continue;
        last = raw;
        const loops = processLasso(raw, { smoothness: r.pick([0, 1, 1, 2]), irregularity: r.pick([0, 0, 0, 0.4, 1]), precision: r.pick([0.6, 1.2, 1.2, 2.5]), seed: r.int(1, 999) });
        const rings = loops.length ? toRings(view, loops) : null;
        if (!rings) continue;
        const value = r.pick(owners);
        // Points well clear of the outline (more than twice the snapping distance), with their owners before.
        const xs = loops.flat().map((p) => p[0]), ys = loops.flat().map((p) => p[1]);
        const checks: Array<{ v: Vec3; inside: boolean; before: string | null }> = [];
        for (let i = 0; i < 30; i++) {
          const p: Pt = [r.float(Math.min(...xs) - 12, Math.max(...xs) + 12), r.float(Math.min(...ys) - 12, Math.max(...ys) + 12)];
          if (Math.min(...loops.map((l) => distPoly(p, l))) < 10) continue;
          const ll = screenToLonLat(view, p[0], p[1]);
          if (!ll) continue;
          const v = lonLatToVec(ll[0], ll[1]);
          checks.push({ v, inside: loops.some((l) => inPoly(p, l)), before: engine.valueAtPoint(spaceId, layerId, v, T) });
        }
        strokes++;
        let painted = true;
        try {
          cmd.paintTerritory(world, engine, { spaceId, layerId, rings, value, snap, mode: BASE });
        } catch (e) {
          // The only acceptable refusal: the shape holds no area at this zoom.
          assert.ok(e instanceof TooSmallError, `seed ${seed} stroke ${k} was refused: ${(e as Error).message}`);
          painted = false;
          tooSmall++;
        }
        for (const c of checks) {
          samples++;
          assert.equal(engine.valueAtPoint(spaceId, layerId, c.v, T), painted && c.inside ? value : c.before, `seed ${seed} stroke ${k}: a point ${c.inside ? 'inside' : 'outside'} the stroke has the wrong owner`);
        }
      }
      const arr = world.arrangement(spaceId);
      assert.deepEqual(arr.validate(), [], `seed ${seed}: the parcel map is sound`);
      const total = arr.leafFaces().reduce((s, f) => s + arr.faceArea(f), 0);
      assert.ok(Math.abs(total - 4 * Math.PI) < 1e-6, `seed ${seed}: the parcels cover the whole map exactly once`);
    }
    assert.ok(strokes > 80 && samples > 1500, 'the trial really ran');
    assert.ok(tooSmall <= 3, `almost every stroke is accepted (${tooSmall} of ${strokes} held no area)`);
  });
}

test('a new outline drawn along a finely drawn border follows it instead of weaving through its points', () => {
  const { world, engine, spaceId, layerId, owners, camera } = setUp('star');
  // A wavy border drawn far zoomed in: hundreds of points a fraction of a pixel apart at the normal zoom.
  const fine = makeView({ ...camera, zoom: camera.zoom + 5 }, W, H);
  const raw: Pt[] = [];
  for (let i = 0; i < 200; i++) { const a = (i / 200) * Math.PI * 2; raw.push([W / 2 + 300 * Math.cos(a) * (1 + 0.04 * Math.sin(9 * a)), H / 2 + 220 * Math.sin(a) * (1 + 0.04 * Math.cos(7 * a))]); }
  cmd.paintTerritory(world, engine, { spaceId, layerId, rings: toRings(fine, processLasso(raw, { smoothness: 1, irregularity: 1, precision: 0.6, seed: 5 }))!, value: owners[0], snap: 4 * radiansPerPixel(fine), mode: BASE });
  const arr = world.arrangement(spaceId);
  const before = arr.segments.size;
  // The same area again at the normal zoom, where the whole fine border lies inside the snapping distance.
  const coarse = makeView(camera, W, H);
  const centre: Pt = [W / 2, H / 2];
  const small: Pt[] = [];
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; small.push([centre[0] + (300 / 32 + 30) * Math.cos(a), centre[1] + (220 / 32 + 30) * Math.sin(a)]); }
  const t0 = performance.now();
  for (let k = 0; k < 6; k++) {
    const shifted = small.map(([x, y]) => [x + k * 5 - 12, y + (k % 2) * 4] as Pt);
    cmd.paintTerritory(world, engine, { spaceId, layerId, rings: toRings(coarse, processLasso(shifted, { smoothness: 1, irregularity: 0, precision: 1.2, seed: 1 }))!, value: owners[1 + (k % 3)], snap: 4 * radiansPerPixel(coarse), mode: BASE });
  }
  assert.deepEqual(arr.validate(), []);
  assert.ok(arr.segments.size - before < 3000, `six ordinary strokes add a modest number of border pieces (${arr.segments.size - before})`);
  assert.ok(performance.now() - t0 < 5000, 'and take no noticeable time');
});

// (D482) The joined line paints an outline that crosses itself as drawn (the user's choice, D23): both loops of a figure
// of eight, nothing outside them.
test('a figure of eight given as one outline paints both its loops', () => {
  const { world, engine, spaceId, layerId, owners, camera } = setUp('star');
  const view = makeView(camera, W, H);
  const eight: Pt[] = [];
  for (let i = 0; i < 120; i++) { const a = (i / 120) * Math.PI * 2; eight.push([W / 2 + 200 * Math.sin(a), H / 2 + 110 * Math.sin(2 * a)]); }
  cmd.paintTerritory(world, engine, { spaceId, layerId, rings: toRings(view, [eight])!, value: owners[0], snap: 4 * radiansPerPixel(view), mode: BASE });
  const at = (x: number, y: number) => { const ll = screenToLonLat(view, x, y)!; return engine.valueAtPoint(spaceId, layerId, lonLatToVec(ll[0], ll[1]), T); };
  assert.deepEqual([at(W / 2 - 120, H / 2 - 40), at(W / 2 + 120, H / 2 + 40)], [owners[0], owners[0]], 'both loops are painted');
  assert.deepEqual([at(W / 2, H / 2 - 100), at(W / 2 + 260, H / 2)], [null, null], 'nothing outside them');
  assert.deepEqual(world.arrangement(spaceId).validate(), []);
});

test('a stroke that crossed itself still paints when one of its loops is too small to hold anything', () => {
  const { world, engine, spaceId, layerId, owners, camera } = setUp('star');
  const view = makeView(camera, W, H);
  const big: Pt[] = [], speck: Pt[] = [];
  for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; big.push([W / 2 + 120 * Math.cos(a), H / 2 - 90 * Math.sin(a)]); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; speck.push([W / 2 + 200 + 1.2 * Math.cos(a), H / 2 - 1.2 * Math.sin(a)]); }
  const snap = 4 * radiansPerPixel(view);
  cmd.paintTerritory(world, engine, { spaceId, layerId, rings: toRings(view, [big, speck])!, value: owners[0], snap, mode: BASE });
  const at = (x: number, y: number) => { const ll = screenToLonLat(view, x, y)!; return engine.valueAtPoint(spaceId, layerId, lonLatToVec(ll[0], ll[1]), T); };
  assert.equal(at(W / 2, H / 2), owners[0], 'the large loop was painted');
  assert.equal(at(W / 2 + 200, H / 2), null, 'the speck was left out');
  assert.deepEqual(world.arrangement(spaceId).validate(), []);
  // On its own, the speck is still refused with a plain message.
  assert.throws(() => cmd.paintTerritory(world, engine, { spaceId, layerId, rings: toRings(view, [speck])!, value: owners[0], snap, mode: BASE }), /too small|encloses no area/);
});
