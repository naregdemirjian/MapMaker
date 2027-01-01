// Land from the real Earth, high lands (Map Studio, D4068): a ball's high lands found, and the real high ground most
// like one of them found again where it lies, turned as it lies, lifted as much as it is lower.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dirOf, type V3 } from '../src/planet/detail/cube.ts';
import { ballCell } from '../src/planet/real-land/ball.ts';
import { SHAPE_N, type Shape } from '../src/planet/real-land/describe.ts';
import { faceCellsOf } from '../src/planet/real-land/lay.ts';
import { EARTH_KM, frameAt, kmBetween, toPlane } from '../src/planet/real-land/pieces.ts';
import { highLandsOf, likeHighLands, rootsOf, HIGH_KM2, HIGH_M } from '../src/planet/real-land/highlands.ts';

/** Lots, the same every run. */
const mulberry = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** A ball of low land (300 m) with high lands on it: each an ellipse (km long and broad, its long side turned by `turn`) of the given height, its sides falling over 100 km. */
function ballOf(lumps: Array<{ at: [number, number]; long: number; broad: number; turn: number; m: number }>): Shape {
  const n = 6 * SHAPE_N * SHAPE_N, tall = new Float32Array(n).fill(300), share = new Float32Array(n).fill(1), d: V3 = [0, 0, 0], xy = new Float64Array(2);
  for (let f = 0; f < 6; f++) {
    const face = faceCellsOf(f, SHAPE_N, EARTH_KM);
    for (let j = 0; j < SHAPE_N; j++) for (let i = 0; i < SHAPE_N; i++) {
      face.dir(i, j, d);
      for (const l of lumps) {
        const c = dirOf(l.at[0], l.at[1]);
        if (c[0] * d[0] + c[1] * d[1] + c[2] * d[2] < 0.9) continue;
        toPlane(frameAt(...l.at), EARTH_KM, d[0], d[1], d[2], xy);
        const u = xy[0] * Math.cos(l.turn) + xy[1] * Math.sin(l.turn), v = -xy[0] * Math.sin(l.turn) + xy[1] * Math.cos(l.turn), r = Math.hypot(u / (l.long / 2), v / (l.broad / 2));
        const edge = (1 - r) * (Math.min(l.long, l.broad) / 2) / 100;
        if (edge > 0) tall[ballCell(SHAPE_N, d)] = 300 + (l.m - 300) * Math.min(1, edge);
      }
    }
  }
  return { radiusKm: EARTH_KM, tall, share } as unknown as Shape;
}

test('a ball\'s high lands: each lump of land above 2,000 m, the largest first, with its middle and its ground', () => {
  const lands = highLandsOf(ballOf([{ at: [20, 10], long: 1200, broad: 700, turn: 0.4, m: 4000 }, { at: [-100, -35], long: 600, broad: 500, turn: 0, m: 3000 }, { at: [150, 50], long: 120, broad: 100, turn: 0, m: 3500 }]));
  assert.equal(lands.length, 2, 'the two great lumps, and not the one too small to be a high land');
  assert.ok(kmBetween(lands[0].at, [20, 10], EARTH_KM) < 80 && kmBetween(lands[1].at, [-100, -35], EARTH_KM) < 80, 'each where it lies');
  assert.ok(lands[0].km2 > lands[1].km2 && lands[1].km2 >= HIGH_KM2, 'the largest first');
  assert.ok(lands[0].km2 > 350_000 && lands[0].km2 < 660_000, `the ground above ${HIGH_M} m of an ellipse of 1,200 by 700 km with sloping sides (${Math.round(lands[0].km2)} km²)`);
});

test('the real high ground most like a planet\'s high land: found where it lies, and lifted as much as it is lower', () => {
  const planet = ballOf([{ at: [20, 10], long: 1200, broad: 700, turn: 0.4, m: 4000 }]);
  // The "Earth": a like lump elsewhere, a fifth lower; a broad low plateau of the same outline; a round one.
  const earth = ballOf([{ at: [-60, -20], long: 1200, broad: 700, turn: 1.3, m: 3300 }, { at: [100, 40], long: 1200, broad: 700, turn: 0.2, m: 1500 }, { at: [0, 55], long: 900, broad: 900, turn: 0, m: 4000 }]);
  const places: Array<[number, number]> = [];
  for (let lat = -60; lat <= 70; lat += 4) for (let lon = -180; lon < 180; lon += 4) places.push([lon, lat]);
  const found = likeHighLands(rootsOf(planet), rootsOf(earth), places, [20, 10], 650, EARTH_KM, mulberry(5), 6);
  assert.ok(found.length > 0 && found.length <= 6);
  assert.ok(kmBetween(found[0].from, [-60, -20], EARTH_KM) < 150, `the like lump first (at ${found[0].from.map((v) => v.toFixed(0)).join(', ')})`);
  assert.ok(found[0].lift > 1.1 && found[0].lift <= 1.25, `lifted towards the planet's height (${found[0].lift.toFixed(2)})`);
  assert.ok(found.every((c, i) => i === 0 || c.unlike >= found[i - 1].unlike), 'the most like first');
  // Not to be used: the next best comes.
  const other = likeHighLands(rootsOf(planet), rootsOf(earth), places, [20, 10], 650, EARTH_KM, mulberry(5), 6, (from) => kmBetween(from, [-60, -20], EARTH_KM) < 900);
  assert.ok(other.length > 0 && other.every((c) => kmBetween(c.from, [-60, -20], EARTH_KM) >= 900), 'real places not to be used are left out');
});
