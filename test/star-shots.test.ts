// Shots and export: camera and history keys that glide, holds and quick moves, cues (a spotlight,
// routes drawing on, names arriving, callouts), a look for one shot, the export's layers and mattes,
// and poster stills written in strips.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import {
  defaultShot, timeAt, cameraAt, withKey, withoutKey, holdAt, quickMove, rescaleShot, newCue, cuesAt, cueStrength, drawnShare, speedText, stillSize,
  type ShotSettings, type FocusCue, type CalloutCue,
} from '../src/presentation/sequence.ts';
import { PASS_DEFS, STAR_PASS_DEFS, matteDefs, shotPasses } from '../src/presentation/export-driver.ts';
// (D482) A star map's passes, in their order (the joined line's ALL_PASSES holds every map's).
import { STAR_PASSES as ALL_PASSES } from '../src/render-engine/star-map-renderer.ts';
import { cueShare } from '../src/render-engine/star-shot.ts';
import { resolveLook, parseLook } from '../src/star-look/look.ts';
import { startStill, writeStillRows, finishStill } from '../src/export/still.ts';
import { filterRows } from '../src/export/png.ts';
import { gregorian, toJSONValue, MS_PER_DAY, type Instant } from '../src/core-time/index.ts';
import type { Camera } from '../src/render-engine/camera.ts';

const Y = (y: number) => gregorian.fromCivil({ year: y });
const days = (t: Instant) => t.day + t.ms / MS_PER_DAY;
const cam = (o: Partial<Camera> = {}): Camera => ({ lon: 0, lat: 0, zoom: 0, rotation: 0, projection: 'starPlane', ...o });

function shot(frames = 101): ShotSettings {
  return defaultShot('space', cam(), Y(2300), Y(2400), 25, frames / 25);
}

test('history keys that glide pass through every key, never run backwards, start and end at rest and keep their speed through a key', () => {
  const s = shot();
  s.time = [
    { frame: 0, at: toJSONValue(Y(2300)), ease: 'glide' },
    { frame: 30, at: toJSONValue(Y(2310)), ease: 'glide' },
    { frame: 70, at: toJSONValue(Y(2380)), ease: 'glide' },
    { frame: 100, at: toJSONValue(Y(2400)), ease: 'glide' },
  ];
  for (const k of s.time) assert.deepEqual(toJSONValue(timeAt(s, k.frame)), k.at, `frame ${k.frame} shows its key exactly`);
  let prev = -Infinity;
  for (let f = 0; f <= 100; f++) { const d = days(timeAt(s, f)); assert.ok(d >= prev - 1e-6, `history never runs backwards (frame ${f})`); prev = d; }
  const speed = (f: number) => days(timeAt(s, f + 0.5)) - days(timeAt(s, f - 0.5));
  assert.ok(speed(0.5) < speed(15) * 0.2, 'it starts at rest');
  assert.ok(speed(99.5) < speed(85) * 0.3, 'and ends at rest');
  const before = days(timeAt(s, 30)) - days(timeAt(s, 29.9)), after = days(timeAt(s, 30.1)) - days(timeAt(s, 30));
  assert.ok(before > 0 && Math.abs(before - after) / before < 0.05, `it keeps its speed through a middle key (${before.toFixed(3)} and ${after.toFixed(3)} days a tenth of a frame)`);
  // Even keys meet a gliding one at their own speed; a held key stands still.
  s.time[1].ease = 'hold';
  assert.equal(timeAt(s, 50).day, Y(2310).day, 'a hold keeps the moment until the next key');
});

test('camera keys glide too: zoom, turn and tilt are carried through every key, and a full turn is a full turn', () => {
  const s = shot();
  s.camera = [
    { frame: 0, camera: cam({ zoom: 0, rotation: 0 }), ease: 'glide' },
    { frame: 50, camera: cam({ zoom: 1, rotation: 180, tilt: 40 }), ease: 'glide' },
    { frame: 100, camera: cam({ zoom: 2, rotation: 360, tilt: 0 }), ease: 'glide' },
  ];
  const mid = cameraAt(s, 50);
  assert.ok(Math.abs(mid.zoom - 1) < 1e-9 && Math.abs(mid.rotation - 180) < 1e-9 && Math.abs((mid.tilt ?? 0) - 40) < 1e-9, 'the middle key is met exactly');
  assert.ok(Math.abs(cameraAt(s, 100).rotation - 360) < 1e-9, 'the map turns all the way round');
  const z = (f: number) => cameraAt(s, f).zoom;
  assert.ok(Math.abs((z(50.1) - z(50)) - (z(50) - z(49.9))) < 1e-4, 'the zoom keeps its speed through the middle key');
  for (let f = 0; f <= 100; f += 5) { const t = cameraAt(s, f).tilt ?? 0; assert.ok(t >= 0 && t <= 40 + 1e-9, `the tilt never swings past a key (${t.toFixed(2)} at ${f})`); }
  // Ease in and out stops at each key instead.
  s.camera[0].ease = 'smooth'; s.camera[1].ease = 'smooth';
  assert.ok(Math.abs(z(50.1) - z(50)) < 1e-3, 'ease in and out settles at the key');
  // Across the date line on a planet the camera goes the short way, keys or not.
  const p = shot();
  p.camera = [{ frame: 0, camera: { lon: 170, lat: 0, zoom: 0, rotation: 0, projection: 'equalEarth' }, ease: 'glide' }, { frame: 100, camera: { lon: -170, lat: 0, zoom: 0, rotation: 0, projection: 'equalEarth' }, ease: 'glide' }];
  assert.ok(Math.abs(Math.abs(cameraAt(p, 50).lon) - 180) < 1e-6, 'halfway between 170° E and 170° W is the date line');
});

test('adding, taking out and holding keys; quick moves; speed in words; a longer shot keeps everything in its place', () => {
  const s = shot();
  const keys = withKey(s.time, { frame: 40, at: toJSONValue(Y(2350)) });
  assert.deepEqual(keys.map((k) => k.frame), [0, 40, 100]);
  // (D482) History moves at an even pace by default in the joined line (D190).
  assert.equal(keys[1].ease, 'linear', 'a new key moves on as the key before it did');
  assert.deepEqual(withoutKey(keys, 40).map((k) => k.frame), [0, 100]);
  assert.deepEqual(withoutKey(keys, 0).map((k) => k.frame), [0, 40, 100], 'the first and last keys always stay');
  const held = holdAt(s, 20, 25);
  assert.deepEqual(held.map((k) => k.frame), [0, 20, 45, 100]);
  assert.deepEqual(held[1].at, held[2].at, 'a hold is two keys showing the same moment');
  assert.deepEqual(held.map((k) => k.ease), ['linear', 'hold', 'linear', 'linear'], 'the hold says so; after it history moves on as before');
  const h = { ...s, time: held };
  assert.equal(speedText(h, 1), 'standing still');
  assert.match(speedText(h, 2), /years a second/);
  assert.equal(timeAt(h, 30).day, timeAt(h, 20).day);
  const push = quickMove(s, 'pushIn');
  assert.equal(push[1].camera.zoom - push[0].camera.zoom, 1, 'push in ends twice as close');
  const turn = quickMove(s, 'turnRight');
  assert.equal(turn[1].camera.rotation, 90);
  const lay = quickMove(s, 'layBack');
  assert.equal(lay[1].camera.tilt, 55);
  const withCues = { ...s, cues: [newCue('focus', s, 50)] };
  const longer = rescaleShot(withCues, 25, 201);
  assert.equal(longer.frames, 201);
  assert.deepEqual(longer.time.map((k) => k.frame), [0, 200]);
  assert.equal(longer.cues![0].inFrame, 100, 'a cue keeps its place in the shot');
  assert.equal(longer.cues![0].outFrame, 200);
});

test('cues: a spotlight fades in and out, routes draw on and stay, names arrive, a callout\'s line grows before its text', () => {
  const s = shot();
  const focus = { ...newCue('focus', s, 20), powers: ['p1'], outFrame: 60, fade: 10 } as FocusCue;
  const draw = { ...newCue('draw', s, 10), routes: ['r1'], outFrame: 30 };
  const names = { ...newCue('names', s, 40), fade: 10 };
  const territory = { ...newCue('names', s, 50), which: 'territory' as const, fade: 0 };
  const callout = { ...newCue('callout', s, 70), text: 'Here', fade: 10 } as CalloutCue;
  s.cues = [focus, draw, names, territory, callout];
  assert.equal(cueStrength(focus, 19), 0);
  assert.ok(cueStrength(focus, 24) > 0 && cueStrength(focus, 24) < 1);
  assert.equal(cueStrength(focus, 40), 1);
  assert.equal(cueStrength(focus, 61), 0);
  assert.equal(drawnShare(draw, 5), 0);
  assert.ok(drawnShare(draw, 20) > 0.3 && drawnShare(draw, 20) < 0.7);
  assert.equal(drawnShare(draw, 80), 1, 'a route stays drawn once drawn');
  const at = (f: number) => cuesAt(s, f);
  assert.equal(at(10).focus.length, 0);
  assert.equal(at(40).focus[0].strength, 1);
  assert.deepEqual(at(40).focus[0].powers, ['p1']);
  assert.equal(at(5).routes!.get('r1'), 0, 'before its cue the route is not there');
  assert.equal(cueShare(at(5).routes, 'r1'), 0);
  assert.equal(cueShare(at(5).routes, 'r2'), null, 'a route no cue names is drawn as usual');
  assert.equal(cueShare(at(30).starNames, 'any-star'), 0, 'every star\'s name is waiting');
  assert.equal(cueShare(at(60).starNames, 'any-star'), 1);
  assert.equal(at(49).territoryNames, 0);
  assert.equal(at(55).territoryNames, 1);
  const c1 = at(72).callouts[0], c2 = at(78).callouts[0];
  assert.ok(c1.line > 0 && c1.alpha === 0, 'the line grows first');
  assert.ok(c2.line === 1 && c2.alpha > 0, 'then the text fades in');
  assert.equal(at(69).callouts.length, 0);
});

test('a look for one shot lies over the map\'s own changes; its switches leave layers out', () => {
  const look = parseLook({ theme: 'deep-field', set: { 'stars.glow': 0.5 } });
  const own = resolveLook(look, {});
  const shotLook = resolveLook(look, { over: { 'stars.glow': 1.4, 'background.nebula': 0 } });
  assert.equal(own.num('stars.glow'), 0.5);
  assert.equal(shotLook.num('stars.glow'), 1.4, 'the shot\'s own setting wins');
  assert.equal(shotLook.num('background.nebula'), 0);
  assert.notEqual(own, shotLook);
  assert.equal(resolveLook(look, {}), own, 'without settings of its own the map\'s look is shared');
  const s = { ...shot(), hide: ['nebula' as const, 'stalks' as const], labels: false };
  const passes = shotPasses(s, ALL_PASSES, false);
  assert.ok(!passes.has('nebula') && !passes.has('stalks') && !passes.has('labels') && passes.has('stars'));
  assert.ok(!shotPasses(shot(), ALL_PASSES, true).has('nebula'), 'a transparent beauty pass has no nebula behind it');
});

test('the export\'s layers of a star map cover every part of the picture once, in drawing order; mattes have names of their own', () => {
  // (D482: a star map's layers are a list of their own, and the combined picture is called "all".)
  const layers = STAR_PASS_DEFS.filter((d) => d.name !== 'all' && d.name !== 'overlays');
  const covered = layers.flatMap((d) => d.passes);
  assert.deepEqual(covered, ALL_PASSES.filter((p) => p !== 'land'), 'each part of a star map is in exactly one layer, bottom to top');
  assert.deepEqual(STAR_PASS_DEFS.find((d) => d.name === 'all')!.passes, ALL_PASSES);
  const names = layers.map((d) => d.name);
  for (const n of ['nebula', 'grid', 'border-glow', 'stalks', 'star-glow', 'callouts']) assert.ok(names.includes(n), `a ${n} layer`);
  const planet = PASS_DEFS.filter((d) => d.name !== 'all' && d.name !== 'overlays').flatMap((d) => d.passes);
  for (const p of ['background', 'graticule', 'land', 'fills', 'borders', 'labels'] as const) assert.ok(planet.includes(p), `planets keep their ${p}`);
  const m = matteDefs([{ id: 'a', name: 'The Union' }, { id: 'b', name: 'The Union' }, { id: 'c', name: '???' }]);
  assert.deepEqual(m.map((d) => d.name), ['matte-the-union', 'matte-the-union-2', 'matte-c']);
  assert.ok(m.every((d) => d.matte && d.blend === 'Track matte'));
});

test('still sizes: paper at a print resolution, either way up, and never past the largest side', () => {
  const s = shot();
  assert.deepEqual(stillSize('a2', true, 300, s), [7016, 4961]);
  assert.deepEqual(stillSize('a2', false, 300, s), [4961, 7016]);
  assert.deepEqual(stillSize('8k', true, 300, s), [7680, 4320]);
  assert.deepEqual(stillSize('shot', true, 300, s), [1920, 1080]);
  const big = stillSize('a0', true, 1200, s);
  assert.ok(Math.max(...big) <= 30000);
});

test('a still written in strips is the same picture as one written whole, with its print resolution', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'still-'));
  try {
    const width = 37, height = 53;
    const rgba = new Uint8Array(width * height * 4);
    for (let i = 0; i < rgba.length; i++) rgba[i] = (i * 7919 + (i >> 5) * 31) & 0xff;
    const job = startStill(dir, { name: 'Poster test', width, height, dpi: 300, credits: ['Test data (CC0): thanks'] });
    for (const [y, rows] of [[0, 20], [20, 20], [40, 13]]) await writeStillRows(job, y, rows, width, rgba.subarray(y * width * 4, (y + rows) * width * 4));
    await assert.rejects(writeStillRows(job, 0, 1, width, rgba.subarray(0, width * 4)), /outside|Expected/);
    const out = await finishStill(job);
    const png = readFileSync(out.file);
    // Read the chunks back.
    let at = 8;
    const idat: Buffer[] = [];
    let phys: Buffer | null = null;
    const types: string[] = [];
    while (at < png.length) {
      const len = png.readUInt32BE(at), type = png.toString('latin1', at + 4, at + 8), data = png.subarray(at + 8, at + 8 + len);
      types.push(type);
      if (type === 'IDAT') idat.push(data);
      if (type === 'pHYs') phys = data;
      at += 12 + len;
    }
    assert.equal(types[0], 'IHDR');
    assert.equal(types[types.length - 1], 'IEND');
    assert.ok(types.includes('tEXt'));
    assert.equal(phys!.readUInt32BE(0), Math.round(300 / 0.0254), 'pixels per metre for 300 pixels per inch');
    assert.deepEqual(new Uint8Array(inflateSync(Buffer.concat(idat))), filterRows(width, height, rgba), 'the rows are those of the whole picture');
    assert.match(readFileSync(out.file.replace(/\.png$/, '_credits.txt'), 'utf8'), /Test data/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
