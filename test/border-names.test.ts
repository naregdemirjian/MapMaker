// Step 7 of the overhaul of border transitions, names (D9011): during a move a country's name stands on the land shown
// as its own. The land's grid by itself, then small histories through the engine and the renderer: the loser's name goes
// with what is left, the gainer's is not carried over the sea, nothing jumps where a further move sets off or one arrives.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cellsFor, Ground, Lattice, type Stack } from '../src/render-engine/front-names.ts';
import { planeOf } from '../src/render-engine/label-place.ts';
import { levelAt } from '../src/render-engine/front-field.ts';
import { easeOf } from '../src/render-engine/front-moves.ts';
import { underOf } from '../src/render-engine/front-layers.ts';
import { makeView } from '../src/render-engine/camera.ts';
import { MapRenderer } from '../src/render-engine/map-renderer.ts';
import { World } from '../src/world-model/world.ts';
import { Engine, type TransitionSpec } from '../src/temporal-engine/engine.ts';
import * as cmd from '../src/domain/commands.ts';
import { gregorian, add, instant, type Instant } from '../src/core-time/index.ts';
import { lonLatToVec } from '../src/geo-kernel/vec.ts';
import { ring, rng } from './helpers.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
(globalThis as any).Path2D ??= class { addPath() {} moveTo() {} lineTo() {} closePath() {} rect() {} arc() {} };

const STILL: Stack = { moves: [], base: true };

test('the room round each cell is the distance to where the land ends, across counted shorter', () => {
  const lattice = new Lattice(planeOf('equirectangular', 0));
  for (let seed = 1; seed <= 6; seed++) {
    const r = rng(seed), cells = { s: 0.01, x0: -0.2, y0: -0.12, nx: 40, ny: 24 }, land = Uint8Array.from({ length: 960 }, () => (r.bool(0.93) ? 1 : 0)), aspect = [1, 3, 6][seed % 3];
    let c = 0;
    const g = new Ground({ lattice, cells, parcelAt: () => c++, stackOf: () => STILL, levelAt: () => 0, onLand: null }), room = g.room(land, aspect);
    assert.equal(c, seed === 1 ? 960 : 0, 'each cell asked for once');
    for (let k = 0; k < 960; k++) {
      let least = Infinity;
      if (!land[k]) { assert.equal(room[k], 0); continue; }
      // (To the middle of the nearest cell that is not land, or beyond the grid's edge, less half a cell.)
      for (let j = -1; j <= 24; j++) for (let i = -1; i <= 40; i++) if (i < 0 || j < 0 || i >= 40 || j >= 24 || !land[j * 40 + i]) least = Math.min(least, Math.hypot(((k % 40) - i) / aspect, Math.floor(k / 40) - j));
      assert.ok(Math.abs(room[k] - Math.max(0.1, least - 0.5) * 0.01) < 1e-6, `seed ${seed}, cell ${k}: ${room[k]} for ${least}`);
    }
  }
});

test('a grid has about as many cells whatever its land\'s shape, and grids of one land lie on one lattice', () => {
  for (const [w, h] of [[1, 1], [3, 0.4], [0.02, 0.5], [0.001, 0.001]]) { const g = cellsFor([0.1, 0.2, 0.1 + w, 0.2 + h]); assert.ok(g.nx * g.ny > 700 && g.nx * g.ny < 9000, `${w} by ${h}: ${g.nx} by ${g.ny}`); assert.ok(g.x0 <= 0.1 && g.y0 <= 0.2 && g.x0 + g.nx * g.s >= 0.1 + w - 1e-9 && g.y0 + g.ny * g.s >= 0.2 + h - 1e-9); }
  const a = cellsFor([0, 0, 1, 1]), b = cellsFor([0.13, 0.21, 1.1, 1.17]);
  assert.equal(a.s, b.s);
  assert.ok(Math.abs((b.x0 - a.x0) / a.s - Math.round((b.x0 - a.x0) / a.s)) < 1e-9);
});

test('the parcels under a grid: the same as asking for each place by itself', () => {
  const r = rng(7), w = new World(), spaceId = cmd.seedProject(w, 'Cells').result.spaceId, layerId = w.all('layer')[0].id, engine = new Engine(w);
  // (Countries of every size, some of them long and crooked, and one island in another.)
  for (let k = 0; k < 14; k++) {
    const x = r.int(0, 24), y = r.int(0, 14), id = cmd.createEntity(w, { type_id: 'polity', name: `C${k}` }).result, n = 5 + r.int(0, 5), big = 0.4 + 5 * r.next();
    const pts = Array.from({ length: n }, (_, i): [number, number] => { const a = (2 * Math.PI * i) / n, d = big * (0.5 + 0.5 * r.next()); return [x + d * Math.cos(a), y + d * Math.sin(a)]; });
    cmd.paintTerritory(w, engine, { spaceId, layerId, ring: ring(pts), value: id, snap: 1e-7, mode: { kind: 'correct', t: { day: -Infinity, ms: 0 } }, transition: null });
  }
  const arr = w.arrangements.get(spaceId)!, RAD = Math.PI / 180;
  let asked = 0;
  for (const box of [[-6, -6, 30, 20], [3, 2, 9, 6], [11, 5, 11.6, 5.4]] as const) for (const lon of [0, 20]) {
    const lattice = new Lattice(planeOf('equirectangular', lon)), cells = cellsFor([(box[0] - lon) * RAD, -box[3] * RAD, (box[2] - lon) * RAD, -box[1] * RAD]);
    const { parcel, places } = lattice.under(cells, {
      parcelAt: (x, y, near) => { asked++; return near ? arr.locateBeside(lonLatToVec(x, y), lonLatToVec(near.lon, near.lat), near.parcel) : arr.locate(lonLatToVec(x, y)); },
    });
    for (let c = 0; c < parcel.length; c++) assert.equal(parcel[c], arr.locate(lonLatToVec(places[2 * c], places[2 * c + 1])), `cell ${c} at ${places[2 * c]}, ${places[2 * c + 1]}`);
  }
  assert.ok(asked > 5000);
});

// ---- small histories

type Box = [number, number, number, number];
interface Step { at: number; to: string; land: Box; days: number; style?: TransitionSpec['style']; old?: boolean }
const base = gregorian.fromCivil({ year: 1900, month: 1, day: 1 }), START = instant(-Infinity, 0), on = (d: number): Instant => { const day = Math.floor(d); return { ...add(base, day), ms: Math.round((d - day) * 86_400_000) }; };
interface Seen { x: number; y: number; size: number; clear: number; lon: number; lat: number; on: string | null; lines: string }

/** Countries with land each, and changes; `at` tells the names of a day as the renderer places them, `now` a fresh renderer's. */
function history(start: Record<string, Box[]>, steps: Step[]) {
  const w = new World(), spaceId = cmd.seedProject(w, 'Names').result.spaceId, layerId = w.all('layer')[0].id, engine = new Engine(w), ids: Record<string, string> = {};
  const box = ([x0, y0, x1, y1]: Box) => ring([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  for (const name of new Set([...Object.keys(start), ...steps.map((s) => s.to)])) ids[name] = cmd.createEntity(w, { type_id: 'polity', name }).result;
  for (const [name, boxes] of Object.entries(start)) cmd.paintTerritory(w, engine, { spaceId, layerId, rings: boxes.map(box), value: ids[name], snap: 1e-7, mode: { kind: 'correct', t: START }, transition: null });
  for (const s of steps) {
    const ev = cmd.createEvent(w, { name: `day ${s.at}`, start: on(s.at), end: null }).result;
    cmd.paintTerritory(w, engine, { spaceId, layerId, ring: box(s.land), value: ids[s.to], snap: 1e-7, mode: { kind: 'new', eventId: ev, at: on(s.at) }, transition: { style: s.style ?? 'border', easing: 'smooth', ...(s.old ? {} : { inTurn: true }), for: { n: s.days, unit: 'day' } } as TransitionSpec });
  }
  const arr = w.arrangements.get(spaceId)!, entities = new Map(w.all('entity').map((e) => [e.id, e])), nameOf = new Map(Object.entries(ids).map(([n, id]) => [id, n])), lookOf = () => ({ roughness: 0, terrain: 0 }) as any;
  const view = makeView({ lon: 7, lat: 3, zoom: Math.log2(360 / 18), rotation: 0, projection: 'equirectangular' }, 1916, 1118);
  const see = (R: any, day: number): { names: Map<string, Seen>; shown(lon: number, lat: number): string | null } => {
    const { tl, states, changing, sig, clock } = R.bordersAt(w, engine, spaceId, layerId, on(day), arr, undefined, { eventLooks: new Map(), project: null, own: false, lookOf }), env = R.moveEnv(arr, engine, spaceId, layerId, clock, lookOf);
    const snap = R.snapFor(`${engine.revision}|${engine.stretchOf(on(day))}|${sig}`, arr, states, changing, engine, spaceId, layerId), groups = new Map<string, any>();
    for (const cg of snap.groups.values()) {
      let st = states.get(cg.lead === undefined || cg.lead < 0 ? cg.region.faces[0] : cg.lead);
      if (cg.lead !== undefined && cg.lead < 0) { const u = underOf(st)!.find((x) => x.move === cg.id)!; st = { value: u.a.value, assignment: u.a, transition: { from: u.from, progress: u.progress, spec: u.spec } }; }
      const { spec, progress: raw } = st.transition, m = env.moves.byMoveId(cg.id), progress = spec.style === 'fade' ? raw : easeOf(spec.easing, raw);
      groups.set(cg.id, { a: st.assignment, ...(m ? { move: cg.id } : {}), spec, progress, raw, advance: spec.style !== 'fade', field: m && spec.style !== 'fade' && progress > 0 ? R.moveField(arr, env, m, st.assignment, spec, lookOf(), 108, 0) : null });
    }
    const labels = R.layerLabels(view, arr, snap, states, entities, null, null, { groups, engine, spaceId, layerId, tl, clock });
    const shown = (lon: number, lat: number): string | null => {
      const f = arr.locate(lonLatToVec(lon, lat)), st = states.get(f);
      if (!st?.transition) return st?.value ?? null;
      const list = [{ move: snap.groupOf.get(f)?.id, value: st.value, progress: st.transition.progress, from: st.transition.from }, ...(underOf(st) ?? []).map((u) => ({ move: u.move, value: u.a.value, progress: u.progress, from: u.from }))];
      for (const l of list) { const g = groups.get(l.move); if (g && (g.field ? levelAt(g.field, lon, lat) <= g.progress : g.progress >= 0.5)) return l.value; }
      return list[list.length - 1].from;
    };
    return { shown: (lon, lat) => nameOf.get(shown(lon, lat)!) ?? null, names: new Map(labels.map((l: any) => { const [lon, lat] = view.projection.invert!([l.x, l.y])!, kept = !l.stays || l.stays([l.x - 2 * l.size, l.y - l.size / 2, l.x + 2 * l.size, l.y + l.size / 2]); return [nameOf.get(l.entityId)!, { x: l.x, y: l.y, size: l.size, clear: kept ? l.style.opacity : 0, lon, lat, on: nameOf.get(shown(lon, lat)!) ?? null, lines: l.lines.join('/') }]; })) };
  };
  const kept = new MapRenderer();
  return {
    at: (day: number) => see(kept, day).names, fresh: (day: number) => see(new MapRenderer(), day).names,
    /** How much of a box shows as a country's land. */
    share: (day: number, name: string, [x0, y0, x1, y1]: Box): number => { const { shown } = see(kept, day); let n = 0; for (let i = 0; i < 40; i++) for (let j = 0; j < 30; j++) if (shown(x0 + ((x1 - x0) * (i + 0.5)) / 40, y0 + ((y1 - y0) * (j + 0.5)) / 30) === name) n++; return n / 1200; },
  };
}
const days = (from: number, to: number, step: number) => Array.from({ length: Math.floor((to - from) / step + 1e-6) + 1 }, (_, i) => from + i * step);
/** Every name that is written stands with its middle on its country's land as it shows, and none goes far from one picture to the next (halving the time between two until it does not matter): the most one went. */
function steady(h: ReturnType<typeof history>, list: number[], what: string): number {
  let was = new Map<string, Seen>(), day0 = list[0], most = 0;
  const gap = (a?: Seen, b?: Seen) => (a && b ? Math.hypot(a.x - b.x, a.y - b.y) * Math.min(a.clear, b.clear) : 0) + 60 * Math.abs((a?.clear ?? 0) - (b?.clear ?? 0));
  for (const d of list) {
    const now = h.at(d);
    for (const [name, l] of now) if (l.clear > 0.2) assert.equal(l.on, name, `${what}, day ${d}: ${name} stands on the land of ${l.on ?? 'nobody'}`);
    for (const name of new Set([...was.keys(), ...now.keys()])) {
      let a = was.get(name), b = now.get(name), g = d === list[0] ? 0 : gap(a, b), lo = day0, hi = d;
      for (let k = 0; k < 14 && g > 8; k++) { const m = (lo + hi) / 2, c = h.at(m).get(name), g0 = gap(a, c), g1 = gap(c, b); if (g0 >= g1) { b = c; hi = m; g = g0; } else { a = c; lo = m; g = g1; } }
      assert.ok(g <= 8, `${what}: ${name} jumps on day ${hi} (${g.toFixed(0)} points)`);
      most = Math.max(most, g);
    }
    was = now; day0 = d;
  }
  return most;
}

test('the loser\'s name goes with what is left of its land, grows smaller, and is gone when nothing is', () => {
  const h = history({ West: [[0, 0, 2, 6]], Middle: [[2, 0, 14, 6]] }, [{ at: 0, to: 'West', land: [2, 0, 14, 6], days: 100 }]);
  steady(h, days(-4, 104, 2), 'all of it taken');
  const sizes = [10, 60, 75, 85].map((d) => h.at(d).get('Middle')!.size), places = [10, 60, 75].map((d) => h.at(d).get('Middle')!.x);
  assert.ok(sizes[0] >= sizes[1] && sizes[1] > sizes[2] && sizes[2] > sizes[3], `smaller and smaller: ${sizes}`);
  assert.ok(places[0] < places[1] && places[1] < places[2], 'before the front');
  assert.ok((h.at(99).get('Middle')?.clear ?? 0) < 0.05 && !h.at(101).has('Middle'));
});

test('a name goes by the land that has fallen, not by the clock: behind a longer move, and through land wide at one end', () => {
  // East's land lies behind a longer move: the front that takes it waits for that one, most of its time.
  const land: Box = [6, 0, 14, 6], h = history({ West: [[0, 0, 2, 6]], Middle: [[2, 0, 6, 6]], East: [land] }, [{ at: 0, to: 'West', land: [2, 0, 6, 6], days: 100 }, { at: 20, to: 'West', land, days: 60 }]);
  const rest = h.at(19).get('East')!, still = days(21, 140, 1).filter((d) => h.share(d, 'East', land) === 1);
  assert.ok(still.length > 40, `it waits: ${still.length} days`);
  for (const d of still.slice(0, -2)) { const l = h.at(d).get('East')!; assert.ok(Math.hypot(l.x - rest.x, l.y - rest.y) < 1e-6 && l.size === rest.size && l.clear === rest.clear, `day ${d}, with all of its land: ${JSON.stringify([rest, l])}`); }
  const half = days(60, 160, 0.5).find((d) => h.share(d, 'East', land) <= 0.5)!, l = h.at(half).get('East')!;
  assert.ok(l.clear > 0.99 && l.size > 0.6 * rest.size && l.x > rest.x, `day ${half}, with half of it: ${JSON.stringify([rest, l])}`);
  steady(h, days(15, 170, 2), 'behind a longer move');
  // Land four times as wide where the front comes from: most of it falls early.
  const wide: Box = [2, 0, 5, 8], arm: Box = [5, 3, 14, 5], g = history({ West: [[0, 0, 2, 8]], Flag: [wide, arm] }, [{ at: 0, to: 'West', land: [2, 0, 14, 8], days: 100 }]);
  const left = (d: number) => (24 * g.share(d, 'Flag', wide) + 18 * g.share(d, 'Flag', arm)) / 42, d0 = days(1, 99, 1).find((d) => left(d) < 0.45)!, w = g.at(-1).get('Flag')!, now = g.at(d0).get('Flag')!;
  assert.ok(d0 < 45 && now.size <= w.size && now.clear > 0.99, `day ${d0}: ${JSON.stringify([w, now])}`);
});

test('at rest names stand where they stand without any of this, also at the first and the last moment of a move', () => {
  const steps: Step[] = [{ at: 0, to: 'West', land: [2, 0, 8, 6], days: 100 }], h = history({ West: [[0, 0, 2, 6]], Middle: [[2, 0, 14, 6]] }, steps);
  for (const [rest, near] of [[-1, 0.001], [101, 99.999]]) for (const name of ['West', 'Middle']) {
    const a = h.at(rest).get(name)!, b = h.at(near).get(name)!;
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 0.5 && Math.abs(a.size - b.size) < 0.2 && b.clear > 0.98 && a.lines === b.lines, `${name} at ${near}: ${JSON.stringify([a, b])}`);
  }
});

test('land won overseas: the name fades out at home and in again over there, and is never at sea', () => {
  const h = history({ West: [[0, 1, 2, 4]], Isle: [[8, 0, 14, 6]] }, [{ at: 0, to: 'West', land: [8, 0, 14, 6], days: 100 }]);
  steady(h, days(-4, 104, 2), 'overseas');
  const xs = days(0, 100, 1).map((d) => h.at(d).get('West')).filter((l) => l && l.clear > 0.02).map((l) => l!.lon);
  assert.ok(xs.every((x) => x < 2 || x > 8), 'at home or over there');
  assert.ok(xs[0] < 2 && xs[xs.length - 1] > 8);
  assert.ok(Math.min(...days(0, 100, 0.5).map((d) => h.at(d).get('West')?.clear ?? 0)) < 0.2, 'faded between the two');
});

test('nothing jumps where a further move sets off, nor where one arrives, however they overlap', () => {
  const start = { West: [[0, 0, 2, 6]] as Box[], Middle: [[2, 0, 10, 6]] as Box[], East: [[10, 0, 14, 6]] as Box[] };
  steady(history(start, [{ at: 0, to: 'West', land: [2, 0, 5, 6], days: 100 }, { at: 30, to: 'East', land: [7, 0, 10, 6], days: 40 }, { at: 55, to: 'West', land: [5, 0, 7, 3], days: 60 }]), days(-4, 140, 2), 'from both sides');
  // Someone else takes what the gainer has not reached yet: no change of the loser's own.
  steady(history(start, [{ at: 0, to: 'West', land: [2, 0, 6, 6], days: 90 }, { at: 60, to: 'East', land: [4, 0, 6, 6], days: 45 }]), days(-4, 120, 2), 'taken over by a third');
  // Won, and lost again on the way.
  steady(history(start, [{ at: 0, to: 'West', land: [2, 0, 10, 6], days: 120 }, { at: 45, to: 'Middle', land: [8, 0, 10, 6], days: 40 }]), days(-4, 140, 2), 'a counter-attack');
  // A fade and patches come to all of their land alike.
  steady(history(start, [{ at: 0, to: 'West', land: [2, 3, 6, 6], days: 60, style: 'fade' }, { at: 20, to: 'East', land: [6, 0, 10, 6], days: 60, style: 'dissolve' }]), days(-4, 90, 2), 'a fade and patches');
});

test('the same picture played, scrubbed back and by itself', () => {
  const h = history({ West: [[0, 0, 2, 6]], Middle: [[2, 0, 10, 6]], East: [[10, 0, 14, 6]] }, [{ at: 0, to: 'West', land: [2, 0, 5, 6], days: 100 }, { at: 30, to: 'East', land: [6, 0, 10, 6], days: 50 }]), list = [10, 40, 60, 79, 81, 95];
  const told = (m: Map<string, Seen>) => [...m].map(([name, l]) => `${name} ${l.lines} ${[l.x, l.y, l.size, l.clear].map((v) => v.toFixed(6)).join(' ')}`);
  const on1 = list.map((d) => told(h.at(d))), back = [...list].reverse().map((d) => told(h.at(d))).reverse(), alone = list.map((d) => told(h.fresh(d)));
  assert.deepEqual(back, on1);
  assert.deepEqual(alone, on1);
});

test('what was made before the overhaul keeps its names as they were: gliding in a straight line', () => {
  const steps: Step[] = [{ at: 0, to: 'West', land: [2, 0, 14, 6], days: 100, old: true }], h = history({ West: [[0, 0, 2, 6]], Middle: [[2, 0, 14, 6]] }, steps), a = h.at(1).get('West')!, m = h.at(50).get('West')!, b = h.at(101).get('West')!;
  assert.ok(Math.abs(m.x - (a.x + b.x) / 2) < 6, `half-way at half its time: ${a.x}, ${m.x}, ${b.x}`);
  assert.ok(h.at(80).get('Middle')!.x - h.at(1).get('Middle')!.x < 1, 'and the loser\'s stands still');
});
