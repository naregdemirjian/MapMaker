// The borders of a town's parts beside other roads (D8049): a road drawn along one takes its place without letting the
// part run out into its neighbour; main roads cross and join each other without hooks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { addThings, createFlatPlan, eachThing } from '../src/domain/flat.ts';
import { strokeRings } from '../src/domain/flat-town-parts.ts';
import { cityAsk, layCity, layoutForCity } from '../src/domain/flat-town-city.ts';
import { goingOn, lineLen, Lines, overTo, runsOf } from '../src/domain/flat-town-lines.ts';
import { buildTownOnMap, changeTown, markOf, newTown, partedOf, townById, type Town } from '../src/domain/flat-town-plan.ts';
import { MIDDLE } from '../src/domain/flat-town-ways.ts';

function city(parts: Array<{ from: [number, number]; to: [number, number]; size: number }>, wide = 8000) {
  const w = new World(); cmd.seedProject(w, 'Town');
  const id = createFlatPlan(w, { name: 'City', width: wide, height: wide * 0.75, ground: false }).result, k = wide / 8000;
  const town = newTown(w, id, strokeRings([[-700 * k, -50 * k], [700 * k, 80 * k]], 700 * k), 'courts').result;
  changeTown(w, id, town, (t) => ({ ...t, parts: parts.map((p, i) => ({ id: `p${i + 1}`, name: `Part ${i + 1}`, rings: strokeRings([p.from, p.to], p.size), way: 'rows', dials: { ...MIDDLE }, seed: 1 })) }), 'parts');
  return { w, id, town };
}

test('a road drawn along the border of a part: the part keeps its ground, and is built again alone', () => {
  // (Its own border has no corner there: the road is laid round it, some metres off, and stops short of closing.)
  for (const [off, gap] of [[8, 40], [-10, 30], [20, 60]] as const) for (const mains of ['none', 'middle', 'grid'] as const) {
    const { w, id, town } = city([{ from: [-300, -40], to: [50, 60], size: 260 }, { from: [180, 100], to: [420, 40], size: 240 }]);
    changeTown(w, id, town, (t) => ({ ...t, mains }), 'main roads');
    const P = partedOf(townById(w, id, town)!), s = P.seams.filter((x) => x.a === 'p1' || x.b === 'p1').sort((a, b) => lineLen(b.geom) - lineLen(a.geom))[0].geom, road: number[] = [], n = s.length / 2;
    let far = 0;
    for (let i = 0; i < n; i++) { if (i) far += Math.hypot(s[i * 2] - s[i * 2 - 2], s[i * 2 + 1] - s[i * 2 - 1]); if (far > lineLen(s) - gap) break; const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = s[b * 2] - s[a * 2], dy = s[b * 2 + 1] - s[a * 2 + 1], l = Math.hypot(dx, dy) || 1; road.push(s[i * 2] - (dy / l) * off, s[i * 2 + 1] + (dx / l) * off); }
    addThings(w, id, [{ kind: 'road', props: { cls: 'main' }, geom: road }], 'by hand');
    buildTownOnMap(w, id, town, 'all');
    const of = (p: string) => { let c = 0; eachThing(w, id, (t) => { if (t.kind === 'building' && t.props.fill === markOf(town, p)) c++; }); return c; };
    for (const p of ['p1', 'p2']) {
      const had = of(p);
      assert.ok(had > 60, `${mains}, ${off} m off, a gap of ${gap}: ${p} has ${had} houses`);
      buildTownOnMap(w, id, town, [p]);
      assert.ok(Math.abs(of(p) / had - 1) < 0.25, `${mains}, ${off} m off, a gap of ${gap}: ${p} built again alone has ${of(p)} houses, before ${had}`);
    }
  }
});

test('a line that gives way to one beside it goes straight on where it only crosses it, and joins it at a slant', () => {
  const at = new Lines([{ geom: [0, 0, 1000, 0] }]), OPEN = -1;
  const runs = (g: number[]) => runsOf(g, 5, 60, (x, y, ux, uy) => { const n = at.near(x, y, 50); return n && Math.abs(n.ux * ux + n.uy * uy) > 0.85 ? n.line : OPEN; });
  // Across it at 20 degrees: one line, as it came.
  const across = [100, -150, 924, 150], through = goingOn(runs(across), at, OPEN);
  assert.ok(runs(across).length === 3 && through.length === 1 && through[0].said === OPEN && Math.abs(lineLen(through[0].geom) - lineLen(across)) < 0.01);
  // Down to it and along it from there: open till it is there.
  const down = goingOn(runs([200, 200, 520, 0, 900, 0]), at, OPEN);
  assert.deepEqual(down.map((r) => r.said), [OPEN, 0]);
  assert.ok(Math.hypot(down[0].geom.at(-2)! - 520, down[0].geom.at(-1)!) < 8, down[0].geom.map(Math.round).join(' '));
  // Beside it all the way: at a slant of about 45 degrees, no step to the side.
  const g = [0, 40, 400, 40]; overTo(g, true, at.near(400, 40, 60)!);
  assert.deepEqual(g.map(Math.round), [0, 40, 360, 40, 400, 0]);
});

test('main roads of a city with parts: hardly a hook', () => {
  let ends = 0, hooks = 0;
  for (const lay of ['grid', 'grown', 'mesh', 'sectors'] as const) {
    const { w, id, town } = city([{ from: [-1100, -200], to: [600, 260], size: 900 }, { from: [900, 400], to: [1500, -300], size: 800 }], 24000);
    changeTown(w, id, town, (t): Town => ({ ...t, mains: 'layout', layout: { id: lay, numbers: layoutForCity(lay, 6300), seed: 2 } }), 'main roads');
    for (const l of layCity(cityAsk(w, id, townById(w, id, town)!, { anew: true, laid: null })).lines) for (const end of [false, true]) {
      const g = l.geom, i = end ? g.length - 2 : 0, s = end ? -2 : 2; if (g.length < 6) { ends++; continue; }
      const ax = g[i + s] - g[i], ay = g[i + s + 1] - g[i + 1], bx = g[i + 2 * s] - g[i + s], by = g[i + 2 * s + 1] - g[i + s + 1], a = Math.hypot(ax, ay), b = Math.hypot(bx, by);
      ends++; if (a > 6 && a < 300 && b > 6 && ax * bx + ay * by < 0.4 * a * b) hooks++;
    }
  }
  assert.ok(ends > 200 && hooks <= 0.03 * ends, `${hooks} hooks at ${ends} ends`);
});
