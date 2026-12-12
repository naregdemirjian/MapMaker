// Strip (D409): bands side by side along a line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import { createFlatPlan, thingsOf } from '../src/domain/flat.ts';
import { ringArea, ringsOverlap, pointInRing, lineLength } from '../src/domain/flat-things.ts';
import { STRIP_TEMPLATES, stripTemplate, stripAlong, stripOnMap, drySide, toShore, bandRoom, type Band } from '../src/domain/flat-strip.ts';

const span = (g: number[], k: 0 | 1) => { let lo = Infinity, hi = -Infinity; for (let i = k; i < g.length; i += 2) { lo = Math.min(lo, g[i]); hi = Math.max(hi, g[i]); } return [lo, hi]; };
const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;

test('along a straight line each band lies where its width says, in order, on the side asked', () => {
  const line = [0, 0, 1000, 0];
  for (const t of STRIP_TEMPLATES) for (const side of [1, -1] as const) {
    const m = stripAlong(line, t.bands, side, 1);
    assert.equal(m.length, 1000);
    assert.equal(m.room, t.bands.reduce((s, b) => s + bandRoom(b), 0));
    let at = 0, a = 0, l = 0;
    for (const b of t.bands) {
      const d0 = at, d1 = at + bandRoom(b);
      at = d1;
      if (b.what === 'land') {
        const g = m.areas[a++], [y0, y1] = span(g.geom, 1).map((v) => v * side).sort((p, q) => p - q);
        assert.equal(g.props!.cover, b.cover);
        assert.ok(near(y0, d0, 0.01) && near(y1, d1, 0.01), `${t.id}: ${b.cover} from ${y0} to ${y1}, for ${d0} to ${d1}`);
        assert.ok(near(ringArea(g.geom), 1000 * b.width, 1), `${t.id}: ${b.cover} ${ringArea(g.geom)} m²`);
      } else if (b.what === 'line') {
        const g = m.lines[l++], [y0, y1] = span(g.geom, 1);
        assert.equal(g.props!.cls, b.cls);
        assert.ok(near(y0 * side, (d0 + d1) / 2, 0.01) && y0 === y1 && near(lineLength(g.geom), 1000, 0.01), `${t.id}: ${b.cls}`);
      } else if (b.what === 'row') {
        assert.ok(m.buildings.length > 1000 / (b.width * 2.2 + b.gap) && m.buildings.length < 1000 / (b.width * 0.5), `${t.id}: ${m.buildings.length} buildings`);
        let wide = 0;
        for (const h of m.buildings) {
          const [y0, y1] = span(h.geom, 1).map((v) => v * side).sort((p, q) => p - q), [x0, x1] = span(h.geom, 0);
          assert.ok(near(y0, d0, 0.01) && y1 <= d1 + 0.01, `${t.id}: a building from ${y0} to ${y1}, for ${d0} to ${d1}`);
          assert.ok(x0 >= 0 && x1 <= 1000);
          wide += x1 - x0;
          assert.equal(h.props!.cls, b.kind);
        }
        assert.ok(near(wide / m.buildings.length, b.width, b.width * 0.2), `${t.id}: usual width ${wide / m.buildings.length} for ${b.width}`);
        for (let i = 1; i < m.buildings.length; i++) assert.ok(span(m.buildings[i].geom, 0)[0] - span(m.buildings[i - 1].geom, 0)[1] >= b.gap - 0.02, `${t.id}: buildings ${i - 1} and ${i} too near`);
      }
    }
    assert.equal(a, m.areas.length); assert.equal(l, m.lines.length);
  }
  // The same try gives the same strip; another try, other houses.
  const b = stripTemplate('beach-walk').bands;
  assert.deepEqual(stripAlong(line, b, 1, 3), stripAlong(line, b, 1, 3));
  assert.notDeepEqual(stripAlong(line, b, 1, 3).buildings, stripAlong(line, b, 1, 4).buildings);
  // Buildings all alike where the user says so; none where they may not stand; nothing from a point.
  const same = stripAlong(line, [{ what: 'row', kind: 'house', width: 10, depth: 8, gap: 2, unequal: 1 }], 1, 1);
  assert.equal(same.buildings.length, 83);
  assert.ok(same.buildings.every((h) => near(ringArea(h.geom), 80, 0.01)));
  assert.equal(stripAlong(line, b, 1, 1, { keepBuilding: (r) => r[0] > 500 }).buildings.every((h) => h.geom[0] > 500), true);
  assert.deepEqual(stripAlong([5, 5], b, 1, 1).areas, []);
});

test('along a bent shore the bands keep their widths and do not fold; houses do not stand on each other', () => {
  // A bay and a headland: the line swings 300 m either way.
  const line: number[] = [];
  for (let x = 0; x <= 3000; x += 150) line.push(x, 300 * Math.sin(x / 480));
  for (const side of [1, -1] as const) {
    const m = stripAlong(line, stripTemplate('beach-park').bands, side, 2);
    const [sand, park1, park2] = m.areas;
    // Every point of the sand's far edge is the sand's width from the line (not nearer: nothing folds).
    const far = (x: number, y: number) => { let d = Infinity; for (let s = 0; s <= 3000; s += 2) d = Math.min(d, Math.hypot(x - s, y - 300 * Math.sin(s / 480))); return d; };
    let worst = 0, least = Infinity;
    for (let i = 0; i < sand.geom.length; i += 2) { const d = far(sand.geom[i], sand.geom[i + 1]); worst = Math.max(worst, d); if (d > 20) least = Math.min(least, d); }
    assert.ok(worst < 156 && least > 140, `${side}: the sand's far edge ${least.toFixed(1)} to ${worst.toFixed(1)} m from the line`);
    assert.ok(ringArea(sand.geom) > 0.85 * 150 * m.length && ringArea(sand.geom) < 1.15 * 150 * m.length);
    assert.ok(ringArea(park1.geom) > 0.7 * 35 * m.length && ringArea(park2.geom) > 0.7 * 35 * m.length);
    assert.equal(m.lines.length, 2);
    assert.ok(m.buildings.length > 100, `${m.buildings.length} buildings`);
    // No house on the sand or the parks, none on its neighbour.
    for (let i = 0; i < m.buildings.length; i++) {
      const g = m.buildings[i].geom, cx = (g[0] + g[4]) / 2, cy = (g[1] + g[5]) / 2;
      for (const a of m.areas) assert.ok(!pointInRing(a.geom, cx, cy), `${side}: building ${i} on ${a.props!.cover}`);
      if (i) assert.ok(!ringsOverlap(g, m.buildings[i - 1].geom), `${side}: buildings ${i - 1} and ${i} overlap`);
      assert.ok(far(cx, cy) > 243, `${side}: building ${i} only ${far(cx, cy).toFixed(1)} m from the line`);
    }
  }
});

test('the dry side is the one away from the water; on the map a strip is ordinary things and one undo', () => {
  const wet = (_x: number, y: number) => y < 0;
  assert.equal(drySide([0, 0, 500, 0], wet), 1);
  assert.equal(drySide([500, 0, 0, 0], wet), -1);
  assert.equal(drySide([0, 0, 500, 0], () => false), 1);
  // A line drawn roughly along a wavy shore goes onto the water's edge; far from water it stays as drawn.
  const edge = (x: number) => 40 * Math.sin(x / 200), sea = (x: number, y: number) => y < edge(x);
  const on = toShore([0, 10, 700, -15, 1500, 20], sea);
  assert.ok(on.moved > 1300, `${on.moved} m moved`);
  let off = 0;
  for (let i = 0; i < on.line.length; i += 2) off = Math.max(off, Math.abs(on.line[i + 1] - edge(on.line[i])));
  assert.ok(off < 1.5, `${off.toFixed(2)} m off the water's edge at most`);
  assert.equal(drySide(on.line, sea), 1);
  const dry = toShore([0, 300, 1500, 300], sea);
  assert.equal(dry.moved, 0);
  assert.deepEqual(dry.line, [0, 300, 1500, 300]);
  const w = new World(); cmd.seedProject(w, 'Strip');
  const id = createFlatPlan(w, { name: 'Shore', width: 4000, height: 3000 }).result, before = thingsOf(w, id).length;
  const bands: Band[] = [...stripTemplate('beach-walk').bands];
  const m = stripAlong([-800, 0, 800, 0], bands, 1, 1), step = stripOnMap(w, id, m, 'beach and coast walk');
  assert.equal(step.label, 'Strip: beach and coast walk');
  const all = thingsOf(w, id);
  assert.equal(all.length - before, m.areas.length + m.lines.length + m.buildings.length);
  assert.equal(all.filter((t) => t.kind === 'area' && t.props.cover === 'sand').length, 1);
  assert.equal(all.filter((t) => t.kind === 'road' && t.props.cls === 'road').length, 1);
  w.applyDiffs(invertDiffs(step.diffs));
  assert.equal(thingsOf(w, id).length, before);
  assert.throws(() => stripOnMap(w, id, stripAlong([0, 0, 800, 0], [{ what: 'gap', width: 30 }], 1, 1), 'nothing'), /Nothing would be made/);
});
