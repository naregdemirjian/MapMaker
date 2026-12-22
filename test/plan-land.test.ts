// A piece of land found on the map's picture (D668): what a line from coast to coast cuts off, a whole island.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { landAround, landCutOff, within, type Sheet } from '../src/domain/plan-land.ts';
import type { Pt } from '../src/domain/plan-line.ts';

type Land = (x: number, y: number) => boolean;
/** Pictures of a flat world `W` by `H` (land where `land` says so): the first one a part of it, each next one four times as wide, the last all of it. */
function pictures(land: Land, W: number, H: number, first: { x: number; y: number; scale: number }, w = 200, h = 120): (n: number) => Sheet | null {
  const made: Array<{ s: Sheet; x: number; y: number; k: number } | null> = [], cx = first.x, cy = first.y, all = 1.1 * Math.max((2 * Math.max(cx, W - cx)) / w, (2 * Math.max(cy, H - cy)) / h);
  const make = (n: number) => {
    const was = n ? made[n - 1] : null;
    if (was?.s.last) return null;
    const k = Math.min(all, first.scale * 4 ** n), x0 = cx - (w / 2) * k, y0 = cy - (h / 2) * k, cover = new Uint8Array(w * h), from = new Int32Array(h), to = new Int32Array(h);
    for (let y = 0; y < h; y++) {
      const v = y0 + (y + 0.5) * k;
      from[y] = Math.max(0, Math.ceil(-x0 / k - 0.5)); to[y] = Math.min(w - 1, Math.floor((W - x0) / k - 0.5));
      if (v < 0 || v > H) { from[y] = w; to[y] = -1; continue; }
      for (let x = from[y]; x <= to[y]; x++) { let some = 0; for (let q = 0; q < 16; q++) if (land(x0 + (x + ((q % 4) + 0.5) / 4) * k, y0 + (y + ((q >> 2) + 0.5) / 4) * k)) some++; cover[y * w + x] = Math.round((some / 16) * 255); }
    }
    return { x: x0, y: y0, k, s: { w, h, cover, area: () => k * k, before: was && { x: (x0 - was.x) / was.k, y: (y0 - was.y) / was.k, a: k / was.k, b: 0 }, world: { from, to }, last: k === all } };
  };
  const at = (n: number): Sheet | null => { while (made.length <= n) made.push(make(made.length)); return made[n]?.s ?? null; };
  return Object.assign(at, { place: (n: number, p: Pt): Pt => { const m = made[n]!; return [m.x + p[0] * m.k, m.y + p[1] * m.k]; }, on: (p: Pt): Pt => { at(0); const m = made[0]!; return [(p[0] - m.x) / m.k, (p[1] - m.y) / m.k]; } });
}
type Pictures = ReturnType<typeof pictures> & { place: (n: number, p: Pt) => Pt; on: (p: Pt) => Pt };
/** Whether a place lies within what was found, on any of the sheets. */
function inside(p: Pictures, found: Pt[][][], x: number, y: number): boolean {
  return found.some((rings, n) => { let on = false; for (const r of rings) { const q = r.map((c) => p.place(n, c)); q.forEach(([ax, ay], i) => { const [bx, by] = q[(i + 1) % q.length]; if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) on = !on; }); } return on; });
}
const lineOf = (p: Pictures, pts: Pt[], n = 60): Pt[] => { const out: Pt[] = []; for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k < n; k++) out.push(p.on([pts[i][0] + ((pts[i + 1][0] - pts[i][0]) * k) / n, pts[i][1] + ((pts[i + 1][1] - pts[i][1]) * k) / n])); out.push(p.on(pts[pts.length - 1])); return out; };
/** Every place of the land is where it should be: in the part cut off or not. */
function check(p: Pictures, found: Pt[][][] | null, land: Land, is: Land, W: number, H: number, step: number, near = 0): void {
  assert.ok(found);
  let wrong = 0, all = 0;
  for (let y = step / 2; y < H; y += step) for (let x = step / 2; x < W; x += step) if (land(x, y)) { all++; if (inside(p, found, x, y) !== is(x, y)) { wrong++; if (wrong < 4) console.log('wrong at', x, y, 'should be', is(x, y)); } }
  assert.ok(all > 50);
  assert.ok(wrong <= near * all, `${wrong} of ${all} places on the wrong side`);
}

test('a line across an island: the smaller part, along the line and off the coast', () => {
  const land: Land = (x, y) => ((x - 100) / 60) ** 2 + ((y - 60) / 35) ** 2 < 1;
  const p = pictures(land, 200, 120, { x: 100, y: 60, scale: 1 }) as Pictures, line = lineOf(p, [[120, 20], [128, 60], [118, 100]]);
  const got = landCutOff(p, line, [{ from: 8, to: 112 }], 200);
  check(p, got, land, (x, y) => x > (y < 60 ? 120 + ((y - 20) / 40) * 8 : 128 - ((y - 60) / 40) * 10), 200, 120, 1.7);
  assert.equal(got!.length, 1);
  assert.ok(got![0].flat().length < 45 + line.length, 'few points beside the line itself');
  // The other way round it is the same land; and further to the left the other part.
  check(p, landCutOff(p, [...line].reverse(), [{ from: 8, to: 112 }], 200), land, (x, y) => x > (y < 60 ? 120 + ((y - 20) / 40) * 8 : 128 - ((y - 60) / 40) * 10), 200, 120, 1.7);
  check(p, landCutOff(p, lineOf(p, [[70, 20], [70, 100]]), [{ from: 6, to: 54 }], 200), land, (x) => x < 70, 200, 120, 1.7);
});
test('a line that ends in the middle of the land, or cuts off next to nothing, parts nothing', () => {
  const land: Land = (x, y) => ((x - 100) / 60) ** 2 + ((y - 60) / 35) ** 2 < 1, p = pictures(land, 200, 120, { x: 100, y: 60, scale: 1 }) as Pictures;
  assert.equal(landCutOff(p, lineOf(p, [[100, 10], [100, 60]]), [{ from: 18, to: 59 }], 200), null);
  assert.equal(landCutOff(p, lineOf(p, [[156, 40], [156, 80]]), [{ from: 10, to: 50 }], 200), null);
});
test('a narrow neck of land: what lies beyond the picture goes with it, seen wider and wider', () => {
  // (Two lands of 3,000 by 1,500, a neck of 12 between them; an island beside the smaller one, and one in a strait so narrow that it shows only from near by.)
  const small: Land = (x, y) => x > 3300 && x < 5600 && y > 500 && y < 2300, big: Land = (x, y) => x > 200 && x < 3200 && y > 200 && y < 2600, neck: Land = (x, y) => x >= 3200 && x <= 3300 && Math.abs(y - 1400) < 6;
  const isle: Land = (x, y) => (x - 5000) ** 2 + (y - 2600) ** 2 < 150 ** 2, land: Land = (x, y) => small(x, y) || big(x, y) || neck(x, y) || isle(x, y);
  const p = pictures(land, 6000, 3000, { x: 3250, y: 1400, scale: 0.5 }) as Pictures;
  const got = landCutOff(p, lineOf(p, [[3250, 1385], [3250, 1415]]), [{ from: 20, to: 40 }], 30);
  check(p, got, land, (x, y) => small(x, y) || (neck(x, y) && x > 3250), 6000, 3000, 23, 0.004);
  assert.ok(got!.length > 2, 'on more than one sheet');
});
test('land that goes round beyond the picture and comes back is not parted; and what comes back goes with its part', () => {
  const ring: Land = (x, y) => { const d = Math.hypot(x - 1000, y - 1000); return d > 500 && d < 700; };
  const p = pictures(ring, 2000, 2000, { x: 1000, y: 400, scale: 2 }) as Pictures;
  assert.equal(landCutOff(p, lineOf(p, [[1000, 280], [1000, 520]]), [{ from: 6, to: 54 }], 100), null);
  // A horseshoe: open at the bottom left, cut at the top; its right arm leaves the picture and comes back to its left.
  const shoe: Land = (x, y) => ring(x, y) && !(x > 700 && x < 1000 && y > 1000), q = pictures(shoe, 2000, 2000, { x: 700, y: 480, scale: 4 }) as Pictures;
  check(q, landCutOff(q, lineOf(q, [[700, 280], [700, 640]]), [{ from: 10, to: 50 }], 100), shoe, (x, y) => x < 700, 2000, 2000, 13, 0.02);
});
test('a lake goes with the land round it, an island in it does not; a whole island is found from a place on it', () => {
  const lake: Land = (x, y) => Math.hypot(x - 60, y - 60) < 25, isle: Land = (x, y) => Math.hypot(x - 60, y - 60) < 8, main: Land = (x, y) => x > 20 && x < 180 && y > 15 && y < 105 && !lake(x, y), land: Land = (x, y) => main(x, y) || isle(x, y);
  const p = pictures(land, 200, 120, { x: 100, y: 60, scale: 1 }) as Pictures, got = landCutOff(p, lineOf(p, [[95, 5], [95, 115]]), [{ from: 6, to: 54 }], 200);
  check(p, got, land, (x, y) => main(x, y) && x < 95, 200, 120, 1.7);
  const at = p.on([60, 62]);
  check(p, landAround(p, at), land, isle, 200, 120, 1.7);
  check(p, landAround(p, p.on([150, 60])), land, main, 200, 120, 1.7);
  assert.equal(landAround(p, p.on([60, 40])), null);
});
test('across the edge of the world, where it meets itself', () => {
  const land: Land = (x, y) => (x < 60 || x > 160) && y > 50 && y < 70, p = pictures(land, 200, 120, { x: 40, y: 60, scale: 0.25 }) as Pictures;
  // (A line at 40: to its left 40 and the 40 at the far end of the world, to its right 20.)
  check(p, landCutOff(p, lineOf(p, [[40, 47], [40, 73]]), [{ from: 8, to: 52 }], 100), land, (x) => x > 40 && x < 60, 200, 120, 1.7, 0.02);
});
test('which cells lie within an outline', () => {
  const edge = Float64Array.from([2, 1, 6, 1, 6, 1, 6, 4, 6, 4, 2, 4, 2, 4, 2, 1]), rows = (c: Uint8Array) => Array.from({ length: 6 }, (_, y) => Array.from(c.subarray(y * 8, y * 8 + 8)).join(''));
  const box = ['00000000', '00111100', '00111100', '00111100', '00000000', '00000000'], round = box.map((r) => r.replace(/./g, (c) => (c === '1' ? '0' : '1')));
  // (Told from any place within it, and from any place outside it for what lies round it.)
  for (let y = 0.35; y < 6; y += 0.7) for (let x = 0.4; x < 8; x += 0.9) { const inside = x > 2 && x < 6 && y > 1 && y < 4; assert.deepEqual(rows(within(8, 6, edge, [x, y])), inside ? box : round, `${x}, ${y}`); }
  // A crooked one that runs out of the picture.
  const r = Array.from({ length: 30 }, (_, i): Pt => [20 + 24 * Math.cos((i * Math.PI) / 15) * (i % 3 ? 1 : 0.6), 14 + 11 * Math.sin((i * Math.PI) / 15)]), e = Float64Array.from(r.flatMap((p, i) => [...p, ...r[(i + 1) % 30]]));
  const is = (x: number, y: number) => { let on = false; r.forEach(([ax, ay], i) => { const [bx, by] = r[(i + 1) % 30]; if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) on = !on; }); return on; };
  for (const p of [[20, 14], [30.2, 9.1], [5.3, 13.7]] as Pt[]) { assert.ok(is(...p)); const got = within(40, 20, e, p); for (let y = 0; y < 20; y++) for (let x = 0; x < 40; x++) assert.equal(got[y * 40 + x], is(x + 0.5, y + 0.5) ? 1 : 0, `${x}, ${y} from ${p}`); }
});
