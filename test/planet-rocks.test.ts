// The rock at the surface, from a planet's plate history (D275): each place's crust followed back with its plate
// through the history's pictures; each kind of rock where its rule puts it; an Earth-like planet's land made of what
// the Earth's is (its lithological map, GLiM: Hartmann and Moosdorf 2012); a layer of the Studio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newDefinition } from '../src/planet/model/definition.ts';
import { Pipeline } from '../src/planet/pipeline/scheduler.ts';
import { LocalExecutor } from '../src/planet/worker/pool.ts';
import { STAGES } from '../src/planet/pipeline/stages.ts';
import { meshAt } from '../src/planet/mesh/icosphere.ts';
import { CRUST, TAG, walkNearest } from '../src/planet/tectonics/plates.ts';
import { featuresOf, POINT } from '../src/planet/tectonics/features.ts';
import { crustPast, rockFamilies, rockMap, ROCK, ROCK_IDS, LOOK_BACK_MYR, type RockHistory } from '../src/planet/tectonics/rocks.ts';
import { colourLayer } from '../src/ui/planet-colors.ts';

const P = { level: 4, durationMyr: 200, frameEveryMyr: 25, sea: true } as const;
const mesh = meshAt(4), n = mesh.n;
type History = RockHistory & { kinds: Uint8Array; times: Float64Array; heights: Int16Array };
async function planet(level = 4, full = false) {
  const d = newDefinition('earthlike', 4), params = full ? { ...P, level, durationMyr: Math.min(d.simulation.spanMyr ?? 500, d.history.ageGyr * 1000) } : P;
  const T = (await new Pipeline(new LocalExecutor()).product('tectonics', d, params)).data as unknown as History;
  return { d, T, m: meshAt(level) };
}

test('an Earth-like planet\'s land at the Studio\'s detail is made of what the Earth\'s is: mostly sedimentary rock, then metamorphic, plutonic and volcanic', async () => {
  const { T, m } = await planet(5, true);
  const r = rockMap(T, m, featuresOf(T as never, m)), fam = rockFamilies(r.landShare);
  const sum = Array.from(r.landShare).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9, `shares of the land add up (${sum})`);
  // The Earth's ice-free land (GLiM): sedimentary about 71 %, metamorphic 14 %, plutonic 8 %, volcanic 7 % (most of
  // the rest of its volcanic rock is flood basalt, which this planet's history did not lay down).
  const said = Object.entries(fam).map(([k, v]) => `${k} ${(100 * v).toFixed(0)} %`).join(', ');
  assert.ok(fam.sedimentary > 0.55 && fam.sedimentary < 0.85, said);
  assert.ok(fam.metamorphic > 0.05 && fam.metamorphic < 0.25, said);
  assert.ok(fam.plutonic > 0.03 && fam.plutonic < 0.18, said);
  assert.ok(fam.volcanic > 0.01 && fam.volcanic < 0.12, said);
  // Limestone a good part of the sedimentary rock (the Earth's: a third).
  assert.ok(r.landShare[ROCK.limestone] > 0.05, `limestone ${(100 * r.landShare[ROCK.limestone]).toFixed(0)} %`);
});

test('each place\'s crust followed back with its plate: old crust through the pictures of the look back, young crust only as far as it is old', async () => {
  const { T } = await planet();
  const past = crustPast(T, mesh), F = T.times.length;
  const within = Array.from(T.times).filter((t) => t <= LOOK_BACK_MYR).length;
  let old = 0, young = 0;
  for (let c = 0; c < n; c++) {
    assert.ok(past.seen[c] >= 1 && past.seen[c] <= within, `followed through ${past.seen[c]} pictures at most ${within}`);
    assert.ok(past.shallow[c] + past.deep[c] + past.low[c] + past.high[c] <= past.seen[c]);
    assert.ok(past.warmShallow[c] <= past.shallow[c] && past.recentWarm[c] <= past.recentSea[c]);
    if (T.kinds[(F - 1) * n + c] === CRUST.continental && T.age[c] > LOOK_BACK_MYR + 50 && past.seen[c] >= within - 1) old++;
    // (Crust made since the picture before the present: seen only now.)
    if (T.age[c] < T.times[F - 2] && past.seen[c] === 1) young++;
  }
  assert.ok(old > 100, `${old} old continental cells followed all the way back`);
  assert.ok(young > 10, `${young} young cells seen only now`);
});

test('each kind of rock where its rule puts it: volcanic by today\'s arcs, ocean floor on oceanic crust, limestone where warm shallow seas lay, shields on old bare continent', async () => {
  const { T } = await planet(), f = featuresOf(T as never, mesh), { rock } = rockMap(T, mesh, f), past = crustPast(T, mesh);
  const F = T.times.length, kind = (c: number) => T.kinds[(F - 1) * n + c];
  // Under each of today's arc volcanoes: the arc's volcanic rock.
  let arcs = 0, onArc = 0;
  for (let i = 0; i < f.pointKind.length; i++) {
    if (f.pointKind[i] !== POINT.arc) continue;
    arcs++;
    if (rock[walkNearest(mesh, f.pointXyz[3 * i], f.pointXyz[3 * i + 1], f.pointXyz[3 * i + 2], 0)] === ROCK.arcVolcanic) onArc++;
  }
  assert.ok(arcs > 50 && onArc === arcs, `${onArc} of ${arcs} arc volcanoes on the arc's rock`);
  let ocean = 0, limestone = 0, warm = 0, shield = 0, bare = 0;
  for (let c = 0; c < n; c++) {
    if (kind(c) === CRUST.oceanic && !(T.tags[c] & TAG.lip)) { ocean++; assert.ok(rock[c] === ROCK.oceanFloor || rock[c] === ROCK.arcVolcanic || rock[c] === ROCK.hotspotVolcanic, `oceanic crust: ${ROCK_IDS[rock[c]]}`); }
    if (rock[c] === ROCK.limestone) { limestone++; if (past.warmShallow[c] >= 1) warm++; }
    if (rock[c] === ROCK.shield) { shield++; if (T.age[c] >= 1500 && T.sediment[c] < 0.3) bare++; }
  }
  assert.ok(ocean > 0.3 * n);
  // (Provinces are smoothed: a cell may take its neighbourhood's rock.)
  assert.ok(limestone > 20 && warm >= 0.8 * limestone, `${warm} of ${limestone} limestone cells once under a warm shallow sea`);
  assert.ok(shield > 20 && bare >= 0.8 * shield, `${bare} of ${shield} shield cells old continent with next to no cover`);
  // The same worked out again.
  assert.deepEqual(rockMap(T, mesh, f).rock, rock);
});

test('the rock map in the pipeline and as a layer of the Studio; none for heights given with no history', async () => {
  const d = newDefinition('earthlike', 4), p = new Pipeline(new LocalExecutor());
  const r = (await p.product('rocks', d, P)).data, rock = r.rock as Uint8Array;
  assert.equal(rock.length, n);
  assert.ok(new Set(rock).size >= 6, 'several kinds of rock');
  const picture = (await p.product('raster', d, { ...P, width: 128, height: 64, layer: 'rock' })).data;
  const raster = picture.raster as Float32Array;
  assert.ok(raster.every((v) => Number.isInteger(v) && v >= 0 && v < ROCK_IDS.length), 'each pixel a kind of rock, never blended');
  const { legend } = colourLayer('rock', raster, 128, 64, { min: 0, max: ROCK_IDS.length - 1 });
  assert.match(legend, /^Rock at the surface: .+… \(from what each place's crust has been through\)$/);
  assert.deepEqual(STAGES.rocks.deps({ level: 4, heights: new Int16Array(1) }), []);
  const none = (await p.product('rocks', d, { level: 4, heights: new Int16Array(n) })).data;
  assert.ok((none.rock as Uint8Array).every((v) => v === ROCK.none));
});
