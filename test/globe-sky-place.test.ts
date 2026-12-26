// (Step 7, D1186) The sky of a place in a galaxy of the user's own (sky-place.ts): the same light as the slow maker of the
// app's own sky gives for the same galaxy, the arms where the galaxy's map has them, and the same sky whoever makes which part.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { galaxyModel, noiseSeedOf, type GalaxySettings } from '../src/space/galaxy.ts';
import { paintedArms } from '../src/space/galaxy-picture.ts';
import { newDesign, summaryOf } from '../src/space/galaxy-design.ts';
import { applyStart, startById } from '../src/space/galaxy-starts.ts';
import { Clouds, QUICK_RULES, type CloudRules } from '../src/globe3d/sky-clouds.ts';
import { GLOW_UNIT, Sky, starMapLight } from '../src/globe3d/sky-maker.ts';
import { PlaceSky, STAR_BYTES, piecesOf, placeIn, starLightOf, starPoints, type PlaceJob } from '../src/globe3d/sky-place.ts';

const own = (more: Partial<GalaxySettings> = {}): GalaxySettings => ({ kind: 'invented', seed: 7, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true, ...more });
const studio = (id: string): GalaxySettings => { const d = applyStart(newDesign({ seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true }, 3), startById(id)!); return { ...own(), ...summaryOf(d), v: 2, design: d }; };
/** (As a worker gets it: plain numbers.) */
const jobOf = (g: GalaxySettings, at: [number, number, number]): PlaceJob => { const m = galaxyModel(g); return JSON.parse(JSON.stringify({ model: m, arms: paintedArms(m), seed: noiseSeedOf(g), ours: g.kind === 'milkyway', at })); };
const HALF_WAY = jobOf(own(), [-26000, 6000, 60]), halfWay = new PlaceSky(HALF_WAY);
const light = (b: number): number => Math.pow(2, (b * 16) / 255 - 16) / GLOW_UNIT;
const lum = (a: ArrayLike<number>, q: number): number => 0.2126 * light(a[q]) + 0.7152 * light(a[q + 1]) + 0.0722 * light(a[q + 2]);
const W = 1024, H = 512;

test('its light is the slow maker’s, seen from the same place of the same galaxy', () => {
  // (Pieces over the whole sky, a dot in sixteen of each: their mean light, quick against slow, and all together.)
  const place = placeIn(HALF_WAY), slow = new Sky(place.g, { ...place.p, limit: halfWay.found.limit }), shown = halfWay.found.shown, ax = place.p.axes, out = new Float32Array(3);
  let all = 0, was = 0;
  const off: number[] = [];
  for (const [x, y] of piecesOf(W, H, 64).filter((_, i) => i % 7 === 3)) {
    const quick = halfWay.piece(W, H, x, y, 64, 64);
    let a = 0, b = 0;
    for (let j = 1; j < 64; j += 4) for (let i = 1; i < 64; i += 4) {
      const ra = (0.5 - (x + i + 0.5) / W) * 2 * Math.PI, dec = (0.5 - (y + j + 0.5) / H) * Math.PI, e = [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)];
      slow.glowToward(ax[0] * e[0] + ax[3] * e[1] + ax[6] * e[2], ax[1] * e[0] + ax[4] * e[1] + ax[7] * e[2], ax[2] * e[0] + ax[5] * e[1] + ax[8] * e[2], Math.PI / H, out, 0);
      a += lum(quick.rgba, 4 * (j * 64 + i)) / shown; b += 0.2126 * out[0] + 0.7152 * out[1] + 0.0722 * out[2];
    }
    all += a; was += b; off.push(Math.abs(Math.log(a / b)));
  }
  assert.ok(Math.abs(all / was - 1) < 0.05, `all together ${(all / was).toFixed(3)} of the slow maker's`);
  off.sort((a, b) => a - b);
  assert.ok(off[off.length >> 1] < 0.06 && off[off.length - 3] < 0.25, `of ${off.length} pieces half within ${(100 * off[off.length >> 1]).toFixed(1)} %, all but two within ${(100 * off[off.length - 3]).toFixed(0)} %`);
  if (process.env.SAY) console.log(`light: all ${(all / was).toFixed(3)}, half within ${(100 * off[off.length >> 1]).toFixed(1)} %, all but two within ${(100 * off[off.length - 3]).toFixed(0)} %`);
});

test('its stars are as many as the slow maker’s, and as bright', () => {
  const place = placeIn(HALF_WAY), limit = 8, slow = new Sky(place.g, { ...place.p, limit }), stars = slow.stars(), shown = halfWay.found.shown;
  // (Counted to a brightness every star of either is far above the faintest of: by its light on the star map.)
  const cut = [6, 7.5].map((m) => starLightOf(m, 5800, 0, shown)[1]);
  const quick = [0, 0], was = [0, 0];
  for (const [x, y] of piecesOf(W, H, 128)) {
    const p = starPoints(halfWay.piece(W, H, x, y, 128, 128).stars, W, H), texel = ((2 * Math.PI) / W) * (Math.PI / H);
    for (let i = 0; i < p.length; i += 6) { const l = (0.2126 * p[i + 3] + 0.7152 * p[i + 4] + 0.0722 * p[i + 5]) * texel * Math.max(Math.hypot(p[i], p[i + 1]), 1e-3); cut.forEach((c, k) => { if (l > c) quick[k]++; }); }
  }
  for (let i = 0; i < stars.n; i++) [6, 7.5].forEach((m, k) => { if (stars.mag[i] < m) was[k]++; });
  quick.forEach((n, k) => assert.ok(n > 0.65 * was[k] && n < 1.5 * was[k], `${n} stars brighter than ${[6, 7.5][k]}, the slow maker ${was[k]}`));
  assert.ok(was[1] > 2000, `(${was[1]} stars)`);
  if (process.env.SAY) console.log(`stars: ${quick.join(', ')} against ${was.join(', ')}`);
});

test('the same sky whoever makes which part of it, in whichever order', () => {
  const again = new PlaceSky(JSON.parse(JSON.stringify(HALF_WAY)));
  assert.deepEqual(again.found, halfWay.found);
  const one = halfWay.piece(W, H, 256, 192, 128, 128), parts = [[64, 64], [0, 64], [64, 0], [0, 0]].map(([dx, dy]) => ({ dx, dy, p: again.piece(W, H, 256 + dx, 192 + dy, 64, 64) }));
  let other = 0, stars = 0;
  for (const { dx, dy, p } of parts) {
    stars += p.stars.length;
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) for (let c = 0; c < 3; c++) if (p.rgba[4 * (y * 64 + x) + c] !== one.rgba[4 * ((y + dy) * 128 + x + dx) + c]) other++;
  }
  assert.equal(other, 0, 'every dot the same, whichever piece it was made in');
  assert.equal(stars, one.stars.length, 'as many stars');
});

test('no dot without light, none beside itself: every kind of galaxy, its poles, its middle, far above it', () => {
  const kinds: Array<[string, GalaxySettings, [number, number, number]]> = [
    ['the Milky Way of new maps', { ...own(), kind: 'milkyway', layout: 2, seed: 1 }, [-17000, 14000, 40]], ['its very middle', own(), [0, 0, 0]],
    ['far above', own({ arms: 2, bar: false, pitch: 18, radiusLy: 62000 }), [-20000, 10000, 30000]], ['beyond its edge', own(), [70000, -60000, 9000]],
    ['a smooth giant', studio('giant'), [-60000, 14000, 60]], ['a ragged dwarf', studio('ragged'), [-5000, 1200, 60]], ['bent edges', studio('ngc4013'), [-20000, 4800, 60]], ['a ghostly giant', studio('malin1'), [-160000, 39000, 60]],
  ];
  for (const [name, g, at] of kinds) {
    const s = new PlaceSky(jobOf(g, at)), { shown, limit, bright } = s.found;
    assert.ok([shown, limit, bright].every(Number.isFinite) && shown > 0.05 && shown < 12 && limit > 2 && limit <= 10, `${name}: shown ${shown.toFixed(2)}, stars to ${limit.toFixed(1)}`);
    for (const [x, y] of [[0, 0], [256, 256], [512, 224], [960, 448]]) {
      const p = s.piece(W, H, x, y, 64, 64), pts = starPoints(p.stars, W, H);
      assert.ok(pts.every(Number.isFinite), `${name}: its stars have numbers`);
      for (let i = 0; i < pts.length; i += 6) assert.ok(Math.abs(Math.hypot(pts[i], pts[i + 1], pts[i + 2]) - 1) < 1e-5);
      // (No dot far brighter or darker than those beside it at the pieces' edges and the poles, where the lines of sight were once read past their end.)
      if (y === 0 || y === 448) for (let j = 1; j < 63; j++) for (let i = 1; i < 63; i++) {
        const q = 4 * (j * 64 + i), a = p.rgba[q + 1], b = 0.25 * (p.rgba[q - 3] + p.rgba[q + 5] + p.rgba[q - 255] + p.rgba[q + 257]);
        assert.ok(Math.abs(a - b) < 14, `${name}: a dot at ${x + i}, ${y + j} is ${a}, those beside it ${b}`);
      }
    }
  }
});

test('its arms and its dust are where the galaxy’s map has them', () => {
  const g = own({ arms: 2, bar: false, pitch: 18, radiusLy: 62000 }), model = galaxyModel(g), { g: made, S } = placeIn(jobOf(g, [-26000, 0, 0])), out = new Float64Array(3), U = 3261.56 * S, arm = model.arms[0];
  // (On an arm's middle line, and half way to the next one.)
  for (const beta of [arm.from + 90, arm.from + 160]) {
    const at = (b: number): [number, number] => { const r = arm.rRef * Math.exp(-(beta - arm.betaRef) * (Math.PI / 180) * Math.tan((arm.pitch * Math.PI) / 180)), th = Math.PI - (b * Math.PI) / 180; return [(r * Math.cos(th)) / U, (r * Math.sin(th)) / U]; };
    const [x, y] = at(beta), [u, v] = at(beta + 90);
    made.shape!.arms(x, y, Math.hypot(x, y), out);
    const on = out[0];
    made.shape!.arms(u, v, Math.hypot(u, v), out);
    assert.ok(on > 0.55 && on > 4 * out[0], `on the arm at ${beta}: ${on.toFixed(2)}, between the arms ${out[0].toFixed(2)}`);
  }
});

test('a round galaxy of old stars has no dark clouds and no pink ones; a faint one is faint', () => {
  const smooth = new PlaceSky(jobOf(studio('smooth'), [-15000, 3600, 60])), wide = placeIn(jobOf(studio('df2'), [-9000, 2200, 60]));
  assert.equal(smooth.g.pink.count, 0);
  assert.equal(smooth.g.dust.clouds, 0);
  assert.ok(smooth.g.shape!.body && wide.g.shape!.body);
  const usual = placeIn(jobOf(studio('smooth'), [-9000, 2200, 60])), at = (p: typeof wide): number => p.g.shape!.body!(1.2, 0, 0);
  assert.ok(at(wide) < 0.35 * at(usual), `${at(wide).toFixed(2)} against ${at(usual).toFixed(2)}`);
});

test('stars are kept in few bytes and come back where they were, as bright', () => {
  const p = halfWay.piece(W, H, 512, 224, 64, 64), n = p.stars.length / STAR_BYTES, pts = starPoints(p.stars, W, H);
  assert.ok(Number.isInteger(n) && n > 50, `${n} stars`);
  assert.equal(pts.length, 6 * n);
  // (The piece they were made for: their directions fall in it, or just beside it for a cluster's.)
  let inside = 0;
  for (let i = 0; i < n; i++) { const x = (0.5 - Math.atan2(pts[6 * i + 1], pts[6 * i]) / (2 * Math.PI)) * W, y = (0.5 - Math.asin(pts[6 * i + 2]) / Math.PI) * H; if (x > 511 && x < 577 && y > 223 && y < 289) inside++; }
  assert.ok(inside > 0.97 * n, `${inside} of ${n}`);
  // (A star has the star map's light for its magnitude, whatever its colour and the dust before it.)
  for (const [mag, T, tau] of [[0, 5800, 0], [4, 25000, 2], [6, 3500, 0.5]]) { const l = starLightOf(mag, T, tau); assert.ok(Math.abs((0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]) / starMapLight(mag) - 1) < 1e-9); }
});

test('the app’s own sky’s clouds are what they were: the quick rules are the places’ alone', () => {
  const clouds = (rules?: CloudRules): number[] => {
    const c = new Clouds(5, [0, 0, 0], rules), id = c.cloud(0, [1, 0.2, 0.05], [0.1, 1, 0.2], 2, 0.05);
    c.blot(id, 1, 0.2, 0.05, 0.055, 0.42); c.blot(id, 1.01, 0.22, 0.05, 0.02, 0.5); c.blot(id, 0.99, 0.17, 0.06, 0.015, 0.8);
    return [[0.2, 0.05], [0.22, 0.05], [0.17, 0.06], [0.21, 0.03], [0.24, 0.07]].map(([y, z]) => { const n = Math.hypot(1, y, z); return c.toward(1 / n, y / n, z / n, Math.PI / 2048) ? +c.tau[0].toFixed(5) : 0; });
  };
  // (Read off the maker of D1049, whose sky the app wears.)
  assert.deepEqual(clouds(), [0.76401, 1.31765, 1.45178, 0.63241, 0.55991]);
  assert.notDeepEqual(clouds(QUICK_RULES), clouds());
});
