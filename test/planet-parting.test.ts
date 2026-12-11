// A welded continent parts in two along one fresh line (the foundation plan's phase 1, D301): on the second
// calculation's worlds with water a group of welded plates breaks as one plate would, cutting through the plates the
// line crosses, its two parts still welded within; the laws before stay for every other world, whose histories are
// what they were.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { stateFrom, groupOf, type TectonicParams, type TectonicState } from '../src/planet/tectonics/state.ts';
import { partInTwo, partByContinents, plateStats, beginAtMargin } from '../src/planet/tectonics/reorganise.ts';
import { runHistory } from '../src/planet/tectonics/history.ts';
import { step } from '../src/planet/tectonics/step.ts';
import { weldOf, WELD } from '../src/planet/tectonics/shape.ts';
import { inlandWater } from '../src/planet/tectonics/erode.ts';
import { CRUST } from '../src/planet/tectonics/plates.ts';

const R = 6371, W = 50 / R;
const params = (over: Partial<TectonicParams> = {}): TectonicParams => ({
  level: 4, seed: 3, radiusKm: R, gravity: 9.8, plates: 6, vigor: 1, continentalFraction: 0.3, oceanFraction: 0.7, regime: 'mobile-lid', ...over,
});
/** Continental crust's volume (sr·km) and area (sr) over the plates given. */
const continents = (st: TectonicState, ids: Iterable<number>) => {
  let v = 0, a = 0;
  for (const id of ids) { const p = st.plates[id]; for (let r = 0; r < st.mesh.n; r++) if (p.member[r] && p.kind[r] === CRUST.continental) { v += st.mesh.area[r] * p.thickness[r]; a += st.mesh.area[r]; } }
  return { v, a };
};

test('the laws of welding and parting: the new ones for the second calculation\'s worlds with water, the laws before for every other', () => {
  const before = weldOf({}), now = weldOf({ seaDepthKm: 2.7 });
  assert.equal(now, WELD);
  assert.deepEqual({ fresh: before.fresh, chance: before.chance, front: before.front, stretch: before.stretch, margins: before.margins }, { fresh: 0, chance: 0.5, front: 0.003, stretch: 24, margins: 0 });
  assert.ok(now.fresh === 1 && now.front > before.front && now.stretch > before.stretch && now.margins > 0);
  assert.equal(now.chance, 0.6, 'with one-sided trenches welds part at 0.6 of the reconsiderations (D319; 0.3 from D301)');
  assert.ok(now.wide === 3 && before.wide === 0 && now.polar === 30 && before.polar === 0, 'the step\'s mends: the new laws only (D317, D319)');
  assert.ok(now.replate > 0 && before.replate === 0, 'each continent to its own plate: the new laws only (D306)');
  assert.equal(weldOf({ seaDepthKm: 0 }), before, 'a world with no water keeps the laws before');
});

test('a welded continent parts in two along a fresh line: plates on the line are cut, each part stays welded and holds its share, the parts move apart, no crust is lost', () => {
  // Six plates in sectors of longitude; a belt of continent across four of them, welded into one group.
  const sector = (x: number, y: number) => Math.min(5, Math.floor(((Math.atan2(y, x) + Math.PI) / (2 * Math.PI)) * 6));
  const st = stateFrom(params({ seaDepthKm: 2.7 }), (c, x, y, z) => {
    const s = sector(x, y);
    return { plate: s, ...(s < 4 && Math.abs(z) < 0.55 ? { kind: CRUST.continental, thickness: 35, age: 1500 } : { kind: CRUST.oceanic, thickness: 7, age: 60 }) };
  }, Array.from({ length: 6 }, () => [0, 0, W] as [number, number, number]));
  st.time = 300;
  for (const id of [1, 2, 3]) st.group[id] = 0;
  for (const id of [0, 1, 2, 3]) st.weldTime[id] = 50;
  const members = st.plates.slice(0, 4), before = continents(st, [0, 1, 2, 3]);
  assert.equal(partInTwo(st, members, plateStats(st)), true);
  // The group's plates now: the four and what was cut from them.
  const parts = st.plates.filter((p) => p.id < 4 || p.id >= 6), groupsNow = new Map<number, number[]>();
  for (const p of parts) groupsNow.set(groupOf(st, p.id), [...(groupsNow.get(groupOf(st, p.id)) ?? []), p.id]);
  assert.equal(groupsNow.size, 2, 'two parts');
  assert.ok(st.plates.length > 6, `plates on the line are cut (${st.plates.length - 6} new)`);
  const after = continents(st, parts.map((p) => p.id));
  assert.ok(Math.abs(after.v - before.v) < 1e-9 * before.v && Math.abs(after.a - before.a) < 1e-9 * before.a, 'the continents\' crust is all there');
  const shares = [...groupsNow.values()].map((ids) => continents(st, ids).a / before.a);
  assert.ok(Math.min(...shares) > 0.5 * WELD.least && Math.min(...shares) <= 0.5 + 1e-9, `each part holds continents (${shares.map((s) => s.toFixed(2)).join(', ')})`);
  // Each part turns as one; the two turn differently (they move apart).
  const turns = [...groupsNow.values()].map((ids) => { for (const id of ids) assert.deepEqual(Array.from(st.plates[id].omega), Array.from(st.plates[ids[0]].omega)); return Array.from(st.plates[ids[0]].omega); });
  assert.ok(Math.hypot(turns[0][0] - turns[1][0], turns[0][1] - turns[1][1], turns[0][2] - turns[1][2]) * R > 20, 'the parts move apart');
  // Their welds count as made anew; the plates that were not of the group are as they were.
  for (const p of parts) if (groupsNow.get(groupOf(st, p.id))!.length > 1) assert.equal(st.weldTime[p.id], st.time);
  assert.ok(groupOf(st, 4) === 4 && groupOf(st, 5) === 5 && st.weldTime[4] === Infinity);
  // Every cell of the world is still on one plate that holds it.
  for (let c = 0; c < st.mesh.n; c++) assert.equal(st.plates[st.owner[c]].member[st.ref[c]], 1);
});

test('a welded group that holds two continents parts into a plate for each (D306): each with the ocean floor nearest it, plates between them cut, no crust lost, the two moving differently; one continent alone does not part', () => {
  // Six plates in sectors of longitude, all welded into one; a continent on sectors 0 and 1, another on 3 and 4.
  const sector = (x: number, y: number) => Math.min(5, Math.floor(((Math.atan2(y, x) + Math.PI) / (2 * Math.PI)) * 6));
  const make = (two: boolean) => {
    const st = stateFrom(params({ seaDepthKm: 2.7 }), (c, x, y, z) => {
      const s = sector(x, y);
      return { plate: s, ...((s < 2 || (two && (s === 3 || s === 4))) && Math.abs(z) < 0.5 ? { kind: CRUST.continental, thickness: 35, age: 1500 } : { kind: CRUST.oceanic, thickness: 7, age: 60 }) };
    }, Array.from({ length: 6 }, () => [0, 0, W] as [number, number, number]));
    st.time = 300;
    for (const id of [1, 2, 3, 4, 5]) st.group[id] = 0;
    for (const id of [0, 1, 2, 3, 4, 5]) st.weldTime[id] = 50;
    return st;
  };
  const one = make(false);
  assert.equal(partByContinents(one, one.plates.slice()), false, 'one continent: nothing to part');
  assert.equal(one.plates.length, 6);
  const st = make(true), all = () => st.plates.map((p) => p.id), before = continents(st, all());
  assert.equal(partByContinents(st, st.plates.slice()), true);
  const groupsNow = new Map<number, number[]>();
  for (const p of st.plates) groupsNow.set(groupOf(st, p.id), [...(groupsNow.get(groupOf(st, p.id)) ?? []), p.id]);
  assert.equal(groupsNow.size, 2, 'a plate for each continent');
  assert.ok(st.plates.length > 6, `the plates between the continents are cut (${st.plates.length - 6} new)`);
  const after = continents(st, all());
  assert.ok(Math.abs(after.v - before.v) < 1e-9 * before.v && Math.abs(after.a - before.a) < 1e-9 * before.a, 'the continents\' crust is all there');
  // Each part holds one whole continent (half of the continents' area), and ocean floor with it.
  for (const ids of groupsNow.values()) {
    assert.ok(Math.abs(continents(st, ids).a / before.a - 0.5) < 0.02, 'one whole continent each');
    let area = 0;
    for (const id of ids) for (let r = 0; r < st.mesh.n; r++) if (st.plates[id].member[r]) area += st.mesh.area[r];
    assert.ok(area > 0.4 * 4 * Math.PI && area < 0.6 * 4 * Math.PI, 'about half of the world goes with each');
  }
  // Each part turns as one; the two turn differently.
  const turns = [...groupsNow.values()].map((ids) => { for (const id of ids) assert.deepEqual(Array.from(st.plates[id].omega), Array.from(st.plates[ids[0]].omega)); return Array.from(st.plates[ids[0]].omega); });
  assert.ok(Math.hypot(turns[0][0] - turns[1][0], turns[0][1] - turns[1][1], turns[0][2] - turns[1][2]) > 0);
  // Their welds count as made anew; every cell of the world is still on one plate that holds it.
  for (const p of st.plates) assert.equal(st.weldTime[p.id], st.time);
  for (let c = 0; c < st.mesh.n; c++) assert.equal(st.plates[st.owner[c]].member[st.ref[c]], 1);
});

test('the water that runs off far from the sea (D301): a third of the coast\'s by 800 km; high ground far inland wetter than the plain beside it, as wet as a coast only at the greatest heights', () => {
  assert.ok(inlandWater(800, 0) > 0.3 && inlandWater(800, 0) < 0.4 && inlandWater(400, 0) > 0.55, 'the land dries half as fast as before');
  assert.ok(inlandWater(5000, 1) > 3 * inlandWater(5000, 0) && inlandWater(5000, 1) < 0.15, 'a plateau a kilometre up, far inland, stays dry');
  assert.ok(inlandWater(5000, 4) > 0.2 && inlandWater(5000, 4) < 0.35 && inlandWater(5000, 16) === 1);
});

test('worlds of the laws before are what they were: a history of the first calculation, pinned', () => {
  const h = runHistory(params({ level: 3, seed: 11, plates: 8 }), { durationMyr: 250, frameEveryMyr: 50 });
  const hash = createHash('sha256').update(Buffer.from(h.heights.buffer, h.heights.byteOffset, h.heights.byteLength)).update(Buffer.from(h.plates)).update(Buffer.from(h.kinds)).digest('hex').slice(0, 16);
  assert.equal(hash, '2bbf4b578317a3b7');
});

test('plates sliding past each other neither make nor take sea floor (D317): a jagged edge is judged by its direction over three rings of cells; where plates close, floor goes down as before', () => {
  // Two plates of sea floor, the boundary a great circle (jagged on the mesh), turning opposite ways about its pole
  // (sliding at 80 km a million years), or about a pole between that and one in the boundary's plane (closing too).
  const nn = [0.3, 0.2, 0.93], l = Math.hypot(...nn), N = nn.map((x) => x / l), w = 40 / R;
  const t = [N[1], -N[0], 0], tl = Math.hypot(...t), T = t.map((x) => x / tl);
  const run = (wide: number, closing: number) => {
    const om = (s: number): [number, number, number] => [s * w * (N[0] + closing * T[0]), s * w * (N[1] + closing * T[1]), s * w * (N[2] + closing * T[2])];
    const before = WELD.wide;
    WELD.wide = wide;
    try {
      const st = stateFrom(params({ seaDepthKm: 2.7, plates: 2, continentalFraction: 0, oceanFraction: 1 }), (c, x, y, z) => {
        const up = x * N[0] + y * N[1] + z * N[2] > 0;
        return { plate: up ? 0 : 1, kind: CRUST.oceanic, thickness: 7, age: up ? 40 : 80 };
      }, [om(1), om(-1)]);
      st.nextReorganisation = Infinity;
      let consumed = 0, created = 0;
      for (let i = 0; i < 30; i++) { const r = step(st, 1); consumed += r.consumed; created += r.created; }
      return { consumed: (consumed / (4 * Math.PI)) * 510, created: (created / (4 * Math.PI)) * 510 };   // million km2
    } finally { WELD.wide = before; }
  };
  assert.equal(WELD.wide, 3);
  const slideBefore = run(0, 0), slide = run(WELD.wide, 0), closeBefore = run(0, 1), close = run(WELD.wide, 1);
  assert.ok(slideBefore.consumed > 4 && slideBefore.created > 4, `judged by a cell's own neighbours, sliding plates took in ${slideBefore.consumed.toFixed(1)} million km2 and made ${slideBefore.created.toFixed(1)}`);
  assert.ok(slide.consumed < 0.2 * slideBefore.consumed && slide.created < 0.2 * slideBefore.created, `sliding: ${slide.consumed.toFixed(2)} taken in, ${slide.created.toFixed(2)} made`);
  assert.ok(close.consumed > 0.85 * closeBefore.consumed && close.consumed < 1.1 * closeBefore.consumed, `closing: ${close.consumed.toFixed(1)} against ${closeBefore.consumed.toFixed(1)}`);
});

test('a trench at sea is one-sided (D319): of two plates of sea floor closing, one goes down along the whole boundary, whatever the floor\'s age cell by cell; before, both went down by turns', () => {
  // Two plates of sea floor closing head on along a great circle; on each the floor is old and young in stripes
  // across the boundary, turned about so that the younger floor is now on one side, now on the other.
  const nn = [0.3, 0.2, 0.93], l = Math.hypot(...nn), N = nn.map((x) => x / l), w = 30 / R;
  const t = [N[1], -N[0], 0], tl = Math.hypot(...t), T = t.map((x) => x / tl);
  const run = (polar: number) => {
    const before = WELD.polar;
    WELD.polar = polar;
    try {
      const st = stateFrom(params({ seaDepthKm: 2.7, plates: 2, continentalFraction: 0, oceanFraction: 1 }), (c, x, y, z) => {
        const up = x * N[0] + y * N[1] + z * N[2] > 0, stripe = Math.floor((Math.atan2(y, x) + Math.PI) / (Math.PI / 6)) % 2 === 0;
        return { plate: up ? 0 : 1, kind: CRUST.oceanic, thickness: 7, age: up === stripe ? 40 : 90 };
      }, [[w * T[0], w * T[1], w * T[2]], [-w * T[0], -w * T[1], -w * T[2]]]);
      st.nextReorganisation = Infinity;
      const cells = () => st.plates.slice(0, 2).map((p) => { let k = 0; for (let r = 0; r < st.mesh.n; r++) if (p.member[r] && p.age[r] > 35) k++; return k; });
      const at0 = cells();
      for (let i = 0; i < 30; i++) step(st, 1);
      const at1 = cells(), lost = [at0[0] - at1[0], at0[1] - at1[1]];
      return { lost, pairs: st.polarity.size };
    } finally { WELD.polar = before; }
  };
  assert.equal(WELD.polar, 30);
  const turns = run(0), one = run(WELD.polar);
  assert.ok(Math.min(...turns.lost) > 0.25 * (turns.lost[0] + turns.lost[1]), `the more buoyant floor on top cell by cell: both plates lose floor (${turns.lost})`);
  assert.equal(turns.pairs, 0);
  assert.ok(one.lost[0] + one.lost[1] > 20 && Math.min(...one.lost) < 0.05 * (one.lost[0] + one.lost[1]), `one plate goes down (${one.lost})`);
  assert.equal(one.pairs, 1);
});

test('subduction begun at a continent\'s margin (D320): the floor going down is one great plate with the sea-floor plates welded behind it, moving at the continent and marked to keep that motion; under the laws before, the continent\'s own floor alone', () => {
  // A continent about the pole with its own old floor round it; a plate of old sea floor welded to it on one
  // side, beyond; the rest of the planet a third plate of young floor, not welded.
  const make = (seaDepthKm: number) => {
    const st = stateFrom(params({ seaDepthKm, plates: 3 }), (c, x, y, z) => {
      if (z > Math.cos(0.35)) return { plate: 0, kind: CRUST.continental, thickness: 35, age: 500 };
      if (z > Math.cos(0.6)) return { plate: 0, kind: CRUST.oceanic, thickness: 7, age: 150 };
      if (z > Math.cos(1.0) && x > 0) return { plate: 1, kind: CRUST.oceanic, thickness: 7, age: 140 };
      return { plate: 2, kind: CRUST.oceanic, thickness: 7, age: 30 };
    }, [[0, W, 0], [0, W, 0], [0, -W, 0]]);
    st.group[1] = 0; st.weldTime[1] = 0;
    return st;
  };
  const cells = (st: TectonicState) => st.plates.reduce((k, p) => k + p.member.reduce((a, m) => a + m, 0), 0);
  for (const wet of [true, false]) {
    const st = make(wet ? 2.7 : 0), before = cells(st), fresh = new Set<number>(), p = st.plates[0], was = [...p.omega];
    const q = beginAtMargin(st, p, plateStats(st), fresh)!;
    assert.ok(q && q.id !== 0, 'a new plate');
    assert.equal(cells(st), before, 'no crust lost');
    const kinds = (pl: typeof p) => { const k = new Set<number>(); for (let r = 0; r < st.mesh.n; r++) if (pl.member[r]) k.add(pl.kind[r]); return [...k]; };
    assert.deepEqual(kinds(p), [CRUST.continental], 'the continent keeps no floor');
    assert.deepEqual(kinds(q), [CRUST.oceanic], 'the new plate is floor alone');
    assert.deepEqual([...p.omega], was, 'the continent moves as before');
    assert.equal(groupOf(st, 2), 2, 'the plate not welded is left alone');
    if (!wet) { assert.equal(groupOf(st, 1), 0, 'the laws before: the welded plate stays with the continent'); assert.equal(fresh.size, 0); continue; }
    assert.equal(groupOf(st, 1), q.id, 'the plate of sea floor welded behind goes with the floor going down');
    assert.deepEqual([...st.plates[1].omega], [...q.omega], 'moving as one');
    assert.deepEqual([...fresh].sort(), [1, q.id].sort(), 'both keep the motion given at this reconsideration');
    // The great plate moves at the continent: at its middle, its motion against the continent's points to the pole.
    const mid = [Math.sin(0.7), 0, Math.cos(0.7)], w = [q.omega[0] - p.omega[0], q.omega[1] - p.omega[1], q.omega[2] - p.omega[2]];
    const v = [w[1] * mid[2] - w[2] * mid[1], w[2] * mid[0] - w[0] * mid[2], w[0] * mid[1] - w[1] * mid[0]];
    const toPole = [-Math.cos(0.7), 0, Math.sin(0.7)], speed = Math.hypot(...v) * R;
    assert.ok(speed > 20 && (v[0] * toPole[0] + v[1] * toPole[1] + v[2] * toPole[2]) * R > 0.8 * speed, `towards the continent at ${speed.toFixed(0)} km/Myr`);
  }
});

test('arcs (D321): fed in every step where sea floor goes down, not an eighth of the time; a thin arc goes down with its plate, a thick one stays up', () => {
  // Two plates of sea floor closing head on along a great circle (60 km a million years); the plate with the
  // older floor goes down. On it, far from the boundary at first, a patch of arc crust.
  const nn = [0.3, 0.2, 0.93], l = Math.hypot(...nn), N = nn.map((x) => x / l), w = 30 / R;
  const t = [N[1], -N[0], 0], tl = Math.hypot(...t), T = t.map((x) => x / tl);
  const run = (laws: Partial<typeof WELD>, patchKm: number) => {
    const before = { ...WELD };
    Object.assign(WELD, laws);
    try {
      const st = stateFrom(params({ seaDepthKm: 2.7, plates: 2, continentalFraction: 0, oceanFraction: 1 }), (c, x, y, z) => {
        const d = x * N[0] + y * N[1] + z * N[2], up = d > 0;
        // (The patch: a belt of the lower plate 700 to 1,400 km from the boundary, all round.)
        const patch = !up && d < -0.11 && d > -0.22;
        return { plate: up ? 0 : 1, kind: patch ? CRUST.arc : CRUST.oceanic, thickness: patch ? patchKm : 7, age: up ? 40 : 90 };
      }, [[w * T[0], w * T[1], w * T[2]], [-w * T[0], -w * T[1], -w * T[2]]]);
      st.nextReorganisation = Infinity;
      // (The crust beyond the floor's 7 km, on both plates: km3.)
      const more = () => { let v = 0; for (const p of st.plates) for (let r = 0; r < st.mesh.n; r++) if (p.member[r]) v += (p.thickness[r] - 7) * st.mesh.area[r]; return v * R * R; };
      const at0 = more();
      let fed = 0;
      for (let i = 0; i < 40; i++) {
        step(st, 1);
        if (i === 9) for (let r = 0; r < st.mesh.n; r++) if (st.plates[0].member[r]) fed += (st.plates[0].thickness[r] - 7) * st.mesh.area[r];
      }
      return { fed: fed * R * R, patch: at0, more: more() };
    } finally { Object.assign(WELD, before); }
  };
  assert.deepEqual([WELD.arcSea, WELD.arcLand, WELD.arcSink], [1, 0.15, 20]);
  // The crust an arc gets in 10 Myr (km3): fed in every step against only when a cell is consumed.
  const now = run({}, 15), was = run({ arcSea: 0, arcLand: 0 }, 15);
  assert.ok(was.fed > 0 && now.fed > 3 * was.fed, `fed ${(now.fed / 1e6).toFixed(1)} million km3 in every step, ${(was.fed / 1e6).toFixed(1)} only when a cell is consumed`);
  // A thin arc on the plate going down goes down with it: its crust is lost. Before, any arc stayed up, scraped onto
  // the plate above (no crust lost); one over `arcSink` thick still does.
  const never = run({ arcSink: 0 }, 15), thick = run({}, 24), thickNever = run({ arcSink: 0 }, 24);
  assert.ok(never.more - now.more > 0.3 * now.patch, `a 15 km arc: ${((never.more - now.more) / 1e6).toFixed(1)} of its ${(now.patch / 1e6).toFixed(1)} million km3 gone down in 40 Myr`);
  assert.ok(Math.abs(thick.more - thickNever.more) < 0.02 * thick.patch, `a 24 km arc stays up (${(thick.more / 1e6).toFixed(1)} against ${(thickNever.more / 1e6).toFixed(1)} million km3 left)`);
});
