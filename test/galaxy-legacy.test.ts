// Today's galaxies never change (D489, the Galaxy Studio's step 1a). The galaxies made before the studio keep their
// shapes, star systems and names on the code they were made with, kept apart in src/space/legacy/; their look follows
// the app (decision 1 of the studio's plan, D488), but only with a decision entry: these fingerprints are renewed only
// with one. Every galaxy below is hashed through what the graphics card is given (the volume's numbers, the arms, the
// single stars, the clouds), the map's catalogue (ids, names, places), the glow's points, the arms' names and lines,
// and a small flat picture (the painter used without a graphics card).
//
// To renew them (only with a decision entry saying why): GALAXY_FINGERPRINTS=write npm test -- test/galaxy-legacy.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { galaxyModel, galaxyCatalogue, galaxyDust, armLabels, DEFAULT_GALAXY, type GalaxySettings } from '../src/space/galaxy.ts';
import { armUniforms, cloudData, starData, volumeParams, DEFAULT_APPEARANCE } from '../src/space/galaxy-content.ts';
import { galaxyPicture } from '../src/space/galaxy-picture.ts';
import { pictureSpec } from '../src/space/galaxy-pictures.ts';
import { GALAXY as GALACTIC_AGES } from '../src/examples/galactic.ts';

const FILE = join(import.meta.dirname, 'fixtures', 'galaxy-fingerprints.json');

/** The galaxies fingerprinted: the Milky Way, Galactic Ages', and galaxies of one's own across every setting's range. */
const FINGERPRINTED: Array<[string, GalaxySettings]> = [
  ['milky way', { ...DEFAULT_GALAXY, kind: 'milkyway' }],
  ['milky way, seed 2, no systems', { ...DEFAULT_GALAXY, kind: 'milkyway', seed: 2, systems: 0 }],
  ['galactic ages', GALACTIC_AGES],
  ['own, the New map page\'s default', { kind: 'invented', seed: 1, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true }],
  ['own, two arms, no bar', { kind: 'invented', seed: 3, systems: 600, arms: 2, pitch: 14, radiusLy: 50000, bar: false }],
  ['own, one tight arm, small', { kind: 'invented', seed: 7, systems: 50, arms: 1, pitch: 4, radiusLy: 1000, bar: true }],
  ['own, eight open arms, giant', { kind: 'invented', seed: 123456, systems: 5000, arms: 8, pitch: 40, radiusLy: 500000, bar: false }],
  ['own, three arms, odd values', { kind: 'invented', seed: 987654321, systems: 333, arms: 3, pitch: 22.5, radiusLy: 72500, bar: true }],
];

const hash = (x: ArrayBufferView | string): string => createHash('sha256').update(typeof x === 'string' ? x : new Uint8Array(x.buffer, x.byteOffset, x.byteLength)).digest('hex').slice(0, 24);
/** Numbers written exactly (every bit of a double), so that a change in the last bit shows. */
const exact = (_k: string, v: unknown): unknown => (typeof v === 'number' ? (Object.is(v, -0) ? '-0' : v.toString(36) + ':' + v) : v);

/** A galaxy's fingerprints. */
function fingerprints(g: GalaxySettings): Record<string, string> {
  const m = galaxyModel(g), seed = g.kind === 'milkyway' ? 11 : g.seed + 11;
  const arms = armUniforms(m), cat = galaxyCatalogue(g), dust = galaxyDust(m, 18000, seed);
  return {
    model: hash(JSON.stringify(m, exact)),
    volumeParams: hash(JSON.stringify(volumeParams(m, DEFAULT_APPEARANCE), exact)),
    armUniforms: hash(JSON.stringify([Array.from(arms.a), Array.from(arms.b), arms.n], exact)),
    starData: hash(starData(m, seed, 200000)),
    cloudData: hash(cloudData(m, seed)),
    catalogue: hash(JSON.stringify([cat.radiusLy, cat.stars], exact)),
    dust: hash(dust.points) + '|' + hash(JSON.stringify([dust.count, dust.colors, dust.size], exact)),
    armLabels: hash(JSON.stringify(armLabels(m), exact)),
    flatPicture: hash(galaxyPicture(pictureSpec(g, 96))),
  };
}

test('today\'s galaxies are unchanged: shapes, star systems, names, what the graphics card is given, the flat picture (D489)', () => {
  const now = Object.fromEntries(FINGERPRINTED.map(([name, g]) => [name, fingerprints(g)]));
  if (process.env.GALAXY_FINGERPRINTS === 'write') {
    writeFileSync(FILE, JSON.stringify(now, null, 1) + '\n');
    return;
  }
  const kept = JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, Record<string, string>>;
  assert.deepEqual(Object.keys(now), Object.keys(kept), 'the same galaxies fingerprinted');
  const changed: string[] = [];
  for (const [name, f] of Object.entries(now)) for (const [k, v] of Object.entries(f)) if (kept[name][k] !== v) changed.push(`${name}: ${k}`);
  assert.deepEqual(changed, [], `today's galaxies changed (renew the fingerprints only with a decision entry): ${changed.join('; ')}`);
});
