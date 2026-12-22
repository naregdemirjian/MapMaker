// The solar system's orbits (D5001): each body's line runs through it and curves as it should, in both distances, in our
// solar system and in one of the user's own; true to scale, a body is as large as it truly is from whichever side it is
// seen, its photograph too, and stays while any of it is in the picture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gregorian } from '../src/core-time/index.ts';
import { AU_KM, RADIUS_KM, solarCatalogue, solarOrbits, orbitTurns, type SolarScale } from '../src/space/solar.ts';
import { ownCatalogue, ownOrbits, ownRadius, FIRST_OWN_ID, type OwnBody, type OwnSystem } from '../src/space/own-system.ts';
import { makeSpaceView, type Vec3 } from '../src/space/space-view.ts';
import { SpaceRenderer, bodyDiscs, trueRadius } from '../src/space/space-renderer.ts';
import { DEFAULT_SKY } from '../src/space/sky-look.ts';

const DATES = [[1610, 1, 7], [1969, 7, 20], [2000, 1, 1], [2026, 12, 22]].map(([year, month, day]) => gregorian.fromCivil({ year, month, day }));
const SCALES: SolarScale[] = ['true', 'compressed'];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const size = (a: Vec3) => Math.hypot(...a);
/** How far a point is from a line of straight pieces. */
function away(p: Vec3, line: Vec3[]): number {
  let near = Infinity;
  for (let i = 1; i < line.length; i++) {
    const d = sub(line[i], line[i - 1]), q = sub(p, line[i - 1]), l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, t = l ? Math.max(0, Math.min(1, (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / l)) : 0;
    near = Math.min(near, size([q[0] - d[0] * t, q[1] - d[1] * t, q[2] - d[2] * t]));
  }
  return near;
}
/** The angle a closed line turns by where it begins (degrees): between its last piece and its first. */
function bend(line: Vec3[]): number {
  const a = sub(line.at(-1)!, line.at(-2)!), b = sub(line[1], line[0]);
  return (Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (size(a) * size(b))))) * 180) / Math.PI;
}
/** Every line through its body: nearer than a thousandth of the body's own radius (true to scale), and smooth there. */
function through(orbits: Array<{ id: number; points: Vec3[] }>, cat: { byId: Map<number, { name: string; x: number; y: number; z: number; radius?: number }> }, what: string): void {
  for (const o of orbits) {
    const s = cat.byId.get(o.id)!, far = away([s.x, s.y, s.z], o.points);
    assert.ok(far <= 1e-3 * (s.radius ?? 1e-6), `${s.name} on its line (${what}): ${far} au off`);
    assert.ok(size(sub(o.points[0], o.points.at(-1)!)) < 1e-9, `${s.name}'s line closed (${what})`);
    assert.ok(bend(o.points) < 0.5, `${s.name}'s line smooth where it is (${what}): ${bend(o.points)}°`);
  }
}

test('the turns a line is drawn through: once round from the body, even steps and finer ones close by it', () => {
  const t = orbitTurns(160);
  assert.equal(t[0], 0);
  assert.equal(t.at(-1), Math.PI * 2);
  for (let i = 1; i < t.length; i++) assert.ok(t[i] > t[i - 1] && t[i] - t[i - 1] <= (Math.PI * 2) / 160 + 1e-12);
  assert.ok(t[1] < 0.0015, 'the nearest a twelfth of a degree off');
});

test('our solar system: every orbit\'s line runs through its planet or moon, in both distances, on any date', () => {
  for (const t of DATES) for (const scale of SCALES) through(solarOrbits(t, scale), solarCatalogue(t, scale), `${scale}, ${gregorian.toCivil(t).year}`);
});

const body = (id: number, kind: OwnBody['kind'], around: number, orbit: Partial<OwnBody['orbit']>, more: Partial<OwnBody> = {}): OwnBody => ({
  id, name: `${kind} ${id}`, kind, around, color: '#88aacc', radiusKm: kind === 'star' ? 700000 : kind === 'moon' ? 1700 : 6400, ...(kind === 'star' ? { star: 'G' } : {}),
  orbit: { au: 0, e: 0, tilt: 0, node: 0, peri: 0, start: 0, ...orbit }, ...more,
} as OwnBody);
/** Two stars round their middle; planets on long and on tipped orbits, one round the second star; moons, two of them on tipped and long orbits of their own. */
const SYSTEM: OwnSystem = { next: FIRST_OWN_ID + 9, bodies: [
  body(FIRST_OWN_ID, 'star', 0, { au: 0.1, e: 0.2, peri: 40 }), body(FIRST_OWN_ID + 1, 'star', 0, { au: 0.3, e: 0.2, peri: 220, tilt: 3 }),
  body(FIRST_OWN_ID + 2, 'planet', 0, { au: 1.4, e: 0.6, tilt: 25, node: 70, peri: 130, start: 200 }), body(FIRST_OWN_ID + 3, 'planet', 0, { au: 6, e: 0.05, start: 77 }),
  body(FIRST_OWN_ID + 4, 'planet', FIRST_OWN_ID + 1, { au: 0.05, e: 0.1, tilt: 60, node: 10, start: 300 }),
  body(FIRST_OWN_ID + 5, 'moon', FIRST_OWN_ID + 3, { au: 0.0026, start: 12 }), body(FIRST_OWN_ID + 6, 'moon', FIRST_OWN_ID + 3, { au: 0.006, e: 0.4, tilt: 70, node: 33, peri: 90, start: 250 }),
  body(FIRST_OWN_ID + 7, 'moon', FIRST_OWN_ID + 2, { au: 0.004, tilt: 158, node: 200, start: 100 }),
] };

test('a solar system of one\'s own: the same, on long and tipped orbits, round a second star, and for its moons', () => {
  for (const t of DATES) for (const scale of SCALES) through(ownOrbits(SYSTEM, t, scale), ownCatalogue(SYSTEM, t, scale), `${scale}, ${gregorian.toCivil(t).year}`);
});

// ------------------------------------------------------------------------------------------- sizes, true to scale

const W = 1600, H = 1000, SIDES = [[-60, 28], [0, 0], [0, 10], [180, 5], [90, 0], [37, -64], [-60, 90]];
/** The renderer on a page that draws nothing (its names alone: the sizes and places are the same). */
function drawn(view: ReturnType<typeof makeSpaceView>, cat: Parameters<SpaceRenderer['render']>[2], photo: boolean): Map<number, { x: number; y: number; r: number; disc?: number }> {
  const page = new Proxy({} as Record<string | symbol, unknown>, { get: (t, k) => (k in t ? t[k] : k === 'measureText' ? (s: string) => ({ width: 6 * s.length }) : () => undefined), set: (t, k, v) => { t[k] = v; return true; } });
  const r = new SpaceRenderer();
  r.render(page as unknown as CanvasRenderingContext2D, view, cat, { transparent: true, grid: false, dropLines: false, names: 'auto', only: 'names', look: { ...DEFAULT_SKY, photo } });
  return new Map((r as unknown as { lastStars: Array<{ id: number; x: number; y: number; r: number; disc?: number }> }).lastStars.map((d) => [d.id, d]));
}
const camera = (lon: number, lat: number, zoom: number, target: Vec3, rotation = 0) => ({ lon, lat, zoom, rotation, projection: 'equirectangular' as const, target });

test('true to scale a body is as large as it truly is from every side, as photographed too; from afar never less than its dot', () => {
  const cat = solarCatalogue(DATES[3], 'true');
  for (const id of [0, 1, 3, 5, 6, 8, 31, 53]) {
    const s = cat.byId.get(id)!, km = RADIUS_KM[id];
    for (const [lon, lat] of SIDES) for (const chart of [false, true]) {
      // Closed in on until it is 200 pixels across; at the target a map unit is `scale` pixels.
      const zoom = Math.log2(100 / ((km / AU_KM) * ((H * 0.46) / 50))), view = makeSpaceView(camera(lon, lat, zoom, [s.x, s.y, s.z], 25), W, H, 50, chart);
      const truly = trueRadius(view, s, s.radius!, view.project([s.x, s.y, s.z])!);
      assert.ok(Math.abs(truly - 100) < 0.01, `${s.name} from ${lon}, ${lat}: ${truly}`);
      for (const photo of [true, false]) {
        const d = drawn(view, cat, photo).get(id)!;
        assert.ok(Math.abs(d.r - 100) < 0.01 && (d.disc === undefined || Math.abs(d.disc - 100) < 0.01), `${s.name} from ${lon}, ${lat}, ${photo ? 'photographed' : 'a disc'}: ${d.r}, ${d.disc}`);
        // Its name begins beside it, not a quarter of it away.
        const [box] = bodyDiscs([{ ...d, id }], 1);
        if (photo && id < 9) assert.ok(Math.abs(box.box[2] - d.x - 101.5) < 0.01, `${s.name}: ${box.box[2] - d.x}`);
      }
    }
  }
  const whole = drawn(makeSpaceView(camera(-60, 28, 0, [0, 0, 0]), 1920, 1080, 50), cat, true);
  assert.equal(whole.get(0)!.r, 3);
  for (const id of [1, 2, 3, 4, 5, 6, 7, 8]) assert.deepEqual([whole.get(id)!.r, whole.get(id)!.disc], [1.8, 2.25]);
});

test('a large body stays while any of it is in the picture, not only while its middle is', () => {
  const cat = solarCatalogue(DATES[3], 'true'), s = cat.byId.get(5)!, zoom = Math.log2(600 / ((RADIUS_KM[5] / AU_KM) * ((H * 0.46) / 50)));
  const at = (dx: number) => { const v = makeSpaceView(camera(-60, 28, zoom, [s.x, s.y, s.z]), W, H, 50), k = dx / v.scale; return drawn(makeSpaceView(camera(-60, 28, zoom, [s.x + v.right[0] * k, s.y + v.right[1] * k, s.z + v.right[2] * k]), W, H, 50), cat, true).get(5); };
  assert.ok(Math.abs(at(0)!.x - W / 2) < 0.1);
  // Its middle 200 pixels past the left edge, 400 of its 600 pixels in the picture.
  assert.ok(Math.abs(at(1000)!.x + 200) < 0.1);
  assert.equal(at(9000), undefined, 'gone once none of it is');
});

test('a moon closed in on keeps its name before its planet; one behind it has none on it', () => {
  // (Seen along the line through Jupiter and Io, from Io's side and from the other.)
  const cat = solarCatalogue(DATES[3], 'true'), io = cat.byId.get(51)!, jupiter = cat.byId.get(5)!, lon = (Math.atan2(io.y - jupiter.y, io.x - jupiter.x) * 180) / Math.PI;
  const zoom = Math.log2(90 / ((RADIUS_KM[51] / AU_KM) * ((H * 0.46) / 50)));
  const names = (side: number) => {
    const page = new Proxy({} as Record<string | symbol, unknown>, { get: (t, k) => (k in t ? t[k] : k === 'measureText' ? (s: string) => ({ width: 6 * s.length }) : () => undefined), set: (t, k, v) => { t[k] = v; return true; } }), r = new SpaceRenderer();
    r.render(page as unknown as CanvasRenderingContext2D, makeSpaceView(camera(side, 0, zoom, [io.x, io.y, io.z]), W, H, 50), cat, { transparent: true, grid: false, dropLines: false, names: 'auto', only: 'names', look: { ...DEFAULT_SKY, photo: true } });
    assert.ok((r as unknown as { lastStars: Array<{ id: number }> }).lastStars.some((d) => d.id === 5), 'Jupiter behind or before it');
    return (r as unknown as { lastNames: string[] }).lastNames;
  };
  assert.ok(names(lon).includes('Io'));
  assert.ok(!names(lon + 180).includes('Io'));
});

test('the name of a planet chosen, held or with a map of its own stands clear of the ring round it', () => {
  const s = solarCatalogue(DATES[3], 'true').byId.get(3)!;
  // (As a dot, and closed in on; the rings are drawn 7, 3 and 4.5 out from the body.)
  for (const [zoom, r] of [[0, 1.8], [Math.log2(60 / ((RADIUS_KM[3] / AU_KM) * ((1080 * 0.46) / 50))), 60]]) for (const [more, ring] of [[{}, 0], [{ selected: 3 }, 7], [{ holdings: new Map([[3, { owner: 'e', name: 'Republic', color: '#cc4444' }]]) }, 3], [{ planets: new Set([3]) }, 4.5]] as const) {
    let at = NaN;
    const page = new Proxy({} as Record<string | symbol, unknown>, { get: (t, k) => (k in t ? t[k] : k === 'measureText' ? (w: string) => ({ width: 6 * w.length }) : k === 'fillText' ? (w: string, x: number) => { if (w === 'Earth') at = x; } : () => undefined), set: (t, k, v) => { t[k] = v; return true; } });
    new SpaceRenderer().render(page as unknown as CanvasRenderingContext2D, makeSpaceView(camera(-60, 90, zoom, [s.x, s.y, s.z]), 1920, 1080, 50), { ...solarCatalogue(DATES[3], 'true'), stars: [s] }, { transparent: true, grid: false, dropLines: false, names: 'auto', only: 'names', look: { ...DEFAULT_SKY, photo: true }, ...(more as object) });
    const from = Math.abs(at < 960 ? 960 - at - 30 : at - 960);
    assert.ok(from >= r + ring + 1.5 && from <= r + ring + 8, `${JSON.stringify(Object.keys(more))}, ${r} across: ${from}`);
  }
});
