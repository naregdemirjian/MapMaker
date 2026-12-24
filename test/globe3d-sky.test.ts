// The globe's own sky (D1040, D1045): a galaxy seen from within, in the form the globe draws.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync, deflateSync } from 'node:zlib';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { Sky, ourGalaxy, sunsPlace, galactic, packStars, starMapLight, skyColour, glowByte, GLOW_UNIT, BRIGHT_FROM, type V3 } from '../src/globe3d/sky-maker.ts';
import { knownSky, type SkyCloudList } from '../src/globe3d/sky-known.ts';
import { Clouds } from '../src/globe3d/sky-clouds.ts';
import { decodeStarPoints, joinStarPoints, starLight } from '../src/globe3d/assets.ts';
import { TRUE_STAR } from '../src/globe3d/light.ts';

const lum = (o: Float32Array | V3, at = 0): number => 0.2126 * o[at] + 0.7152 * o[at + 1] + 0.0722 * o[at + 2];
const sky = new Sky(ourGalaxy(), sunsPlace());
const glow = (lon: number, lat: number, texel = Math.PI / 512): Float32Array => { const out = new Float32Array(3), d = galactic(lon, lat); sky.glowToward(d[0], d[1], d[2], texel, out, 0); return out; };

test('the sky is the same every time it is made', () => {
  const again = new Sky(ourGalaxy(), sunsPlace());
  for (const [l, b] of [[0, 0], [30, 2], [180, -5], [77, 40], [280.5, -32.9]]) {
    const d = galactic(l, b), a = new Float32Array(3), c = new Float32Array(3);
    sky.glowToward(d[0], d[1], d[2], Math.PI / 512, a, 0); again.glowToward(d[0], d[1], d[2], Math.PI / 512, c, 0);
    assert.deepEqual(Array.from(a), Array.from(c), `the glow toward ${l}, ${b}`);
  }
  const s1 = sky.stars(3, 64), s2 = again.stars(3, 64);
  assert.ok(s1.n > 100, `a part of the stars holds stars (${s1.n})`);
  assert.deepEqual(Array.from(s1.mag), Array.from(s2.mag));
  assert.deepEqual(Array.from(s1.dir), Array.from(s2.dir));
});

test('the band is bright, its middle brightest, the poles dark, and nothing is without a number', () => {
  const mean = (l0: number, l1: number, b0: number, b1: number): number => {
    let s = 0, n = 0;
    for (let l = l0; l <= l1; l += 2) for (let b = b0; b <= b1; b += 1) { const g = glow(l, b); assert.ok(g.every((v) => Number.isFinite(v) && v >= 0), `a number toward ${l}, ${b}`); s += lum(g); n++; }
    return (s / n) * GLOW_UNIT;
  };
  const middle = mean(-20, 20, -8, 8), sides = mean(70, 110, -8, 8), far = mean(160, 200, -8, 8), north = lum(glow(0, 90)) * GLOW_UNIT, south = lum(glow(0, -90)) * GLOW_UNIT;
  // (In the star map's units the globe had before: its band's middle about 0.1, its poles 0.002.)
  assert.ok(middle > 0.05 && middle < 0.2, `the middle ${middle.toFixed(4)}`);
  assert.ok(middle > 2 * sides && sides > 1.5 * far, `the middle ${middle.toFixed(4)}, the sides ${sides.toFixed(4)}, the far side ${far.toFixed(4)}`);
  assert.ok(north > 0.001 && north < 0.004 && south > 0.001 && south < 0.004, `the poles ${north.toFixed(4)}, ${south.toFixed(4)}`);
  assert.ok(far > 2 * north, 'the band shows all the way round');
});

test('the dust reddens what it dims', () => {
  // Toward the middle, beside the lane, the bulge shows through the dust: redder than the bulge seen above it. (In
  // the lane's own middle the dust hides the bulge altogether: what shows there is the nearer light, less reddened.)
  let through = 0, above = 0, n = 0;
  for (let l = -6; l <= 6; l += 1) for (const side of [1, -1]) {
    const a = glow(l, 3 * side), b = glow(l, 14 * side);
    through += a[0] / Math.max(a[2], 1e-9); above += b[0] / Math.max(b[2], 1e-9); n++;
  }
  assert.ok(through / n > 1.5 * (above / n), `red against blue: ${(through / n).toFixed(2)} through the dust, ${(above / n).toFixed(2)} above it`);
});

test('the stars: counted by brightness as the real sky, crowding toward the band', () => {
  // (To magnitude 7.5 only: a twentieth of the whole sky's work.)
  const near = new Sky(ourGalaxy(), { ...sunsPlace(), limit: 7.5 }), s = near.stars();
  const ax = sunsPlace().axes;
  let n5 = 0, n65 = 0, band = 0, cap = 0;
  for (let i = 0; i < s.n; i++) {
    const m = s.mag[i], x = s.dir[3 * i], y = s.dir[3 * i + 1], z = s.dir[3 * i + 2];
    assert.ok(Math.abs(x * x + y * y + z * z - 1) < 1e-4 && Number.isFinite(m) && m <= 7.5, 'a star has a place and a magnitude');
    if (m < 5) n5++;
    if (m < 6.5) n65++;
    // (Its latitude in the galaxy: the picture's direction on the galaxy's pole.)
    const sinb = ax[2] * x + ax[5] * y + ax[8] * z;
    if (Math.abs(sinb) < Math.sin((10 * Math.PI) / 180)) band++; else if (Math.abs(sinb) > Math.sin((60 * Math.PI) / 180)) cap++;
  }
  assert.ok(n65 > 7500 && n65 < 11000, `${n65} stars to the eye's limit (the real sky: about 9,000)`);
  assert.ok(n65 / n5 > 4 && n65 / n5 < 7.5, `${(n65 / n5).toFixed(1)} times more to magnitude 6.5 than to 5 (the real sky: 5.6)`);
  assert.ok(s.n / n65 > 2.4 && s.n / n65 < 4.2, `${(s.n / n65).toFixed(1)} times more again to 7.5 (the real sky: 2.9)`);
  // (A square degree of the band against one near the poles: |b| < 10 is 17.4 % of the sky, |b| > 60 13.4 %.)
  const ratio = band / 0.174 / (cap / 0.134);
  assert.ok(ratio > 1.6 && ratio < 6, `the band holds ${ratio.toFixed(1)} times the stars of the poles' sky`);
});

// ---------------------------------------------------------------- the dust's clouds, and the real sky's
test('a cloud of dust holds the same dust through small dots and through large ones, and is uneven', () => {
  // One cloud a kiloparsec off, some 40 pc across: its dust over its face, through fine dots and through coarse ones.
  const cl = new Clouds(5, [0, 0, 0]), id = cl.cloud(1, [1, 0, 0]);
  cl.blot(id, 1, 0, 0, 0.02, 1);
  const over = (n: number): { mean: number; most: number } => {
    let sum = 0, most = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const u = ((i + 0.5) / n - 0.5) * 0.12, v = ((j + 0.5) / n - 0.5) * 0.12, l = Math.hypot(1, u, v);
      const k = cl.toward(1 / l, u / l, v / l, 0.12 / n);
      let tau = 0;
      for (let e = 0; e < k; e++) tau += cl.tau[e];
      assert.ok(Number.isFinite(tau) && tau >= 0, 'an optical depth');
      sum += tau; most = Math.max(most, tau);
    }
    return { mean: sum / (n * n), most };
  };
  const fine = over(96), coarse = over(12);
  assert.ok(fine.mean > 0.02, `the cloud holds dust (${fine.mean.toFixed(3)})`);
  assert.ok(Math.abs(coarse.mean / fine.mean - 1) < 0.2, `the same dust: ${coarse.mean.toFixed(3)} through coarse dots, ${fine.mean.toFixed(3)} through fine ones`);
  assert.ok(fine.most > 6 * fine.mean, `uneven: its thickest place ${(fine.most / fine.mean).toFixed(1)} times its mean`);
  // And away from it there is none.
  assert.equal(cl.toward(0, 1, 0, 0.001), 0);
});

const cloudList = JSON.parse(readFileSync('scripts/sky-near-clouds.json', 'utf8')) as SkyCloudList;

test("the real sky's catalogued clouds: places and kinds, and what the maker is told of them", () => {
  assert.ok(cloudList.dark.length > 6000 && cloudList.pink.length > 400, `${cloudList.dark.length} dark clouds, ${cloudList.pink.length} glowing ones`);
  for (const c of cloudList.dark) assert.ok(Math.abs(c[0]) <= 360 && Math.abs(c[1]) <= 90 && (c[2] === 0 || c[2] === 1 || c[2] === 2), `a dark cloud's place and kind: ${c}`);
  for (const c of cloudList.pink) assert.ok(Math.abs(c[0]) <= 360 && Math.abs(c[1]) <= 90 && c[3] >= 0, `a glowing cloud's place: ${c}`);
  const k = knownSky(cloudList);
  assert.equal(k.dark.length % 6, 0); assert.equal(k.ways.length % 5, 0); assert.equal(k.pink.length % 4, 0);
  assert.ok(k.dark.length / 6 > 4000, `${k.dark.length / 6} blots`);
  for (let i = 0; i < k.dark.length; i += 6) {
    assert.ok(k.dark[i + 2] > 0.1 && k.dark[i + 2] < 8 && k.dark[i + 3] > 0 && k.dark[i + 4] >= 0.08 && k.dark[i + 4] <= k.reach * 1.6, `a blot's width, depth and distance: ${k.dark.slice(i, i + 6)}`);
    assert.ok(k.dark[i + 5] >= 0 && k.dark[i + 5] < k.ways.length / 5, 'a blot belongs to a cloud');
  }
  // The same again from the same list.
  assert.deepEqual(Array.from(knownSky(cloudList).dark.slice(0, 600)), Array.from(k.dark.slice(0, 600)));
});

test('over the real Earth the great dark clouds stand where the real ones do', () => {
  const ours = new Sky(ourGalaxy(), sunsPlace(knownSky(cloudList)));
  const mean = (s: Sky, l0: number, l1: number, b0: number, b1: number): number => {
    const out = new Float32Array(3);
    let sum = 0, n = 0;
    for (let l = l0; l <= l1; l += 1) for (let b = b0; b <= b1; b += 1) { const d = galactic(l, b); s.glowToward(d[0], d[1], d[2], Math.PI / 512, out, 0); assert.ok(out.every((v) => Number.isFinite(v) && v >= 0)); sum += lum(out); n++; }
    return sum / n;
  };
  // The Great Rift's near part (Aquila's clouds) lies north of the plane: far darker than the same stretch south of it.
  const riftNorth = mean(ours, 24, 34, 2, 6), riftSouth = mean(ours, 24, 34, -6, -2);
  assert.ok(riftNorth < 0.75 * riftSouth, `the Aquila Rift ${riftNorth.toFixed(1)}, the band south of it ${riftSouth.toFixed(1)}`);
  // Ophiuchus' clouds, high north of the middle, against the same height south of it.
  const oph = mean(ours, -10, 0, 13, 19), mirror = mean(ours, -10, 0, -19, -13);
  assert.ok(oph < 0.8 * mirror, `Ophiuchus ${oph.toFixed(1)}, as far south ${mirror.toFixed(1)}`);
  // The Coalsack, beside the Southern Cross, against the band on both sides of it.
  const sack = mean(ours, -59, -55, -2, 1), beside = 0.5 * (mean(ours, -66, -62, -2, 1) + mean(ours, -52, -48, -2, 1));
  assert.ok(sack < 0.8 * beside, `the Coalsack ${sack.toFixed(1)}, the band beside it ${beside.toFixed(1)}`);
  // And it is the same sky every time.
  const again = new Sky(ourGalaxy(), sunsPlace(knownSky(cloudList)));
  for (const [l, b] of [[0, 3], [28, 4], [-57, -1], [172, -15]]) {
    const d = galactic(l, b), a = new Float32Array(3), c = new Float32Array(3);
    ours.glowToward(d[0], d[1], d[2], Math.PI / 512, a, 0); again.glowToward(d[0], d[1], d[2], Math.PI / 512, c, 0);
    assert.deepEqual(Array.from(a), Array.from(c), `the glow toward ${l}, ${b}`);
  }
});

test("the stars' file is read back by the globe as it was written", async () => {
  const n = 500, dir = new Float32Array(n * 3), light = new Float32Array(n * 3), mags: number[] = [];
  for (let i = 0; i < n; i++) {
    const ra = (i * 2.399963) % (2 * Math.PI), dec = Math.asin(((i + 0.5) / n) * 1.9 - 0.95), m = -1 + (i % 23) * 0.5;
    dir.set([Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)], 3 * i);
    const c = skyColour(3000 + 53 * i), e = starMapLight(m);
    light.set([e * c[0], e * c[1], e * c[2]], 3 * i); mags.push(m);
  }
  const p = packStars(dir, light), file = new Uint8Array(16 + deflateSync(p.body).length);
  file.set(p.head); file.set(deflateSync(p.body), 16);
  const back = await decodeStarPoints(file, (z) => new Uint8Array(inflateSync(z)));
  assert.equal(back.x.length, n);
  assert.equal(back.w, 4096);
  // Each star again: its place within a sixteenth of a dot, its light within the bytes' step (7 % a colour).
  const texel = ((2 * Math.PI) / back.w) * (Math.PI / back.h), found = new Set<number>();
  for (let k = 0; k < n; k++) {
    const ra = (0.5 - back.x[k] / back.w) * 2 * Math.PI, dec = (0.5 - back.y[k] / back.h) * Math.PI;
    let best = -1, bestD = 1e9;
    for (let i = 0; i < n; i++) {
      // (The straight distance between the two directions: an angle from their product would lose the small ones.)
      const d = Math.hypot(dir[3 * i] - Math.cos(dec) * Math.cos(ra), dir[3 * i + 1] - Math.cos(dec) * Math.sin(ra), dir[3 * i + 2] - Math.sin(dec));
      if (d < bestD) { bestD = d; best = i; }
    }
    assert.ok(bestD < (2 * Math.PI) / back.w / 8, `star ${k} stands where it was put (${bestD})`);
    found.add(best);
    const decTrue = Math.asin(dir[3 * best + 2]);
    for (let c = 0; c < 3; c++) {
      const got = starLight(back.light[3 * k + c]) * texel * Math.cos(decTrue), want = light[3 * best + c];
      assert.ok(Math.abs(Math.log(got / want)) < 0.08, `star ${k}'s light, colour ${c}: ${got} for ${want}`);
    }
  }
  assert.equal(found.size, n, 'every star is there once');
});

test("a bright star's light on the map gives its true light by the globe's own rule", () => {
  // light.ts TRUE_STAR: true light = e k (e / at)^power. Five magnitudes are a hundred times.
  const truly = (m: number): number => { const e = starMapLight(m); return e * TRUE_STAR.k * Math.pow(e / TRUE_STAR.at, TRUE_STAR.power); };
  for (const m of [-1.46, 0, 2, 4, 5.5]) assert.ok(Math.abs(2.5 * Math.log10(truly(0) / truly(m)) - m) < 0.02, `magnitude ${m}`);
  // And fainter stars fall away steadily, with no step.
  for (let m = -1.5; m < 10; m += 0.25) assert.ok(starMapLight(m + 0.25) < starMapLight(m) && starMapLight(m + 0.25) > 0.7 * starMapLight(m), `no step at ${m}`);
});

test("the glow's bytes hold the globe's scale", () => {
  assert.equal(glowByte(1), 255);
  assert.equal(glowByte(2 ** -16), 0);
  assert.equal(glowByte(2 ** -8), 128);
});

// ---------------------------------------------------------------- the sky as it ships
const GLOBE = 'data/globe/';
const read = async (name: string) => decodeStarPoints(new Uint8Array(readFileSync(GLOBE + name)), (z) => new Uint8Array(inflateSync(z)));
/** A star's magnitude from its bytes (the maker's own rule, turned back; green is the yardstick). */
const magOf = (b: number, w: number, h: number, y: number): number => {
  const light = starLight(b) * ((2 * Math.PI) / w) * (Math.PI / h) * Math.cos((0.5 - y / h) * Math.PI);
  let lo = -3, hi = 14;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (starMapLight(m) > light) lo = m; else hi = m; }
  return (lo + hi) / 2;
};

test('the app ships its own sky: the faint stars, two kinds of bright stars, and nothing of the sky before', async () => {
  assert.ok(!existsSync(GLOBE + 'stars-glow-2k.webp') && !existsSync(GLOBE + 'stars-points.bin'), "NASA's and ESA's sky is gone");
  assert.ok(existsSync(GLOBE + 'sky-glow.webp'));
  const faint = await read('sky-stars.bin'), real = await read('sky-stars-earth.bin'), own = await read('sky-stars-own.bin');
  for (const s of [faint, real, own]) assert.deepEqual([s.w, s.h], [4096, 2048]);
  assert.ok(faint.x.length > 250000 && faint.x.length < 500000, `${faint.x.length} faint stars`);
  assert.ok(real.x.length > 7000 && real.x.length < 10000, `${real.x.length} real bright stars`);
  assert.ok(own.x.length > 7000 && own.x.length < 11500, `${own.x.length} invented bright stars`);
  // (The faint stars are all fainter than the bright ones' limit, the bright ones all brighter: none is drawn twice.)
  let brightest = 99;
  for (let i = 0; i < faint.x.length; i += 97) brightest = Math.min(brightest, magOf(faint.light[3 * i + 1], faint.w, faint.h, faint.y[i]));
  assert.ok(brightest > BRIGHT_FROM - 0.7, `the faint stars' brightest tried: magnitude ${brightest.toFixed(2)}`);
  // One run for the globe: the faint ones, then the real bright ones, then the invented.
  const all = joinStarPoints([faint, real, own]);
  assert.equal(all.x.length, faint.x.length + real.x.length + own.x.length);
  assert.equal(all.x[faint.x.length], real.x[0]);
  assert.equal(all.light[3 * (faint.x.length + real.x.length) + 1], own.light[1]);
});

test("the real Earth's sky has Orion's belt where it stands, an invented world's has not", async () => {
  const real = await read('sky-stars-earth.bin'), own = await read('sky-stars-own.bin');
  // (Alnitak, Alnilam, Mintaka: right ascension and declination of 2000, degrees; all brighter than magnitude 2.5.)
  const belt = [[85.19, -1.94], [84.05, -1.20], [83.00, -0.30]];
  const near = (s: typeof real, ra: number, dec: number): number => {
    let n = 0;
    for (let i = 0; i < s.x.length; i++) {
      const a = (0.5 - s.x[i] / s.w) * 360, d = (0.5 - s.y[i] / s.h) * 180, da = ((a - ra + 540) % 360) - 180;
      if (Math.hypot(da * Math.cos((dec * Math.PI) / 180), d - dec) < 0.1 && magOf(s.light[3 * i + 1], s.w, s.h, s.y[i]) < 2.8) n++;
    }
    return n;
  };
  for (const [ra, dec] of belt) assert.equal(near(real, ra, dec), 1, `a bright star at ${ra}, ${dec}`);
  assert.equal(belt.reduce((a, [ra, dec]) => a + near(own, ra, dec), 0), 0, "no star of Orion's belt in an invented sky");
});

test("the data list names the app's own sky, its files as they are, and no longer NASA's and ESA's", () => {
  const list = JSON.parse(readFileSync('data/datasets.json', 'utf8')) as Array<{ id: string; licence: string; credit: string; sources: Array<{ file: string; sha256: string }> }>;
  assert.ok(!list.some((d) => d.id === 'svs-deep-star-maps-2020'));
  assert.ok(!list.some((d) => /Gaia/.test(d.credit)), "no credit to ESA's Gaia remains");
  const sky = list.find((d) => d.id === 'globe-sky')!;
  assert.match(sky.licence, /public domain/);
  for (const s of sky.sources) {
    const file = s.file.endsWith('.json') ? 'scripts/' + s.file : GLOBE + s.file;
    assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'), s.sha256, s.file);
  }
  // (The glow, three files of stars, and the two lists of facts: the real bright stars, the real sky's clouds.)
  assert.deepEqual(sky.sources.map((s) => s.file).sort(), ['sky-bright-stars.json', 'sky-glow.webp', 'sky-near-clouds.json', 'sky-stars-earth.bin', 'sky-stars-own.bin', 'sky-stars.bin']);
});
