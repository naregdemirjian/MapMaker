// The starting galaxies' pictures that come with the software (D3026; src/space/galaxy6-starts.ts): one for each start, made from
// the numbers it has now, and handed out only where it shows the galaxy asked for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { newDesign, designSet, summaryOf, type GalaxyDesign } from '../src/space/galaxy-design.ts';
import type { GalaxySettings } from '../src/space/galaxy.ts';
import { addRing } from '../src/space/galaxy-rings.ts';
import { applyStart, START_GROUPS } from '../src/space/galaxy-starts.ts';
import { START_PICTURE, startMadeFrom, startPicture, startPictureFile } from '../src/space/galaxy6-starts.ts';
import { setLook6 } from '../src/space/galaxy6-view-on.ts';

const STARTS = START_GROUPS.flatMap((g) => g.starts), REMAKE = 'docs/research/galaxy-look/b6/start-pictures.py makes it again (how: its first lines)';
const fresh = (): GalaxyDesign => newDesign({ seed: 77, systems: 300, arms: 3, pitch: 20, radiusLy: 30000, bar: true }, 9);
const asG = (d: GalaxyDesign, more: Partial<GalaxySettings> = {}): GalaxySettings => ({ ...summaryOf(d), kind: 'invented', v: 2, design: d, ...more });

test('every start has its picture, a small one, made from the numbers the start has now', () => {
  const made = JSON.parse(readFileSync('data/galaxies/starts/made-from.json', 'utf8')) as Record<string, string>;
  for (const st of STARTS) {
    const file = startPictureFile(st.id); assert.ok(existsSync(file), `${st.id} has no picture: ${REMAKE}`); assert.ok(statSync(file).size < 24000, `${st.id}: a small file`);
    // (its size, as the file says it: the frame header of a JPEG)
    const b = readFileSync(file); let i = 2; while (b[i + 1] < 0xc0 || b[i + 1] > 0xc2) i += 2 + b.readUInt16BE(i + 2); assert.deepEqual([b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)], [START_PICTURE.width, START_PICTURE.height], st.id);
    assert.equal(made[st.id], startMadeFrom(st), `${st.id} (${st.name}): its numbers, or the laws that make a galaxy of them, are no longer those its picture shows: ${REMAKE}`);
  }
  assert.deepEqual(readdirSync('data/galaxies/starts').sort(), [...STARTS.map((s) => `${s.id}.jpg`), 'made-from.json'].sort(), 'no picture of a start that is gone');
});

test('a start shows its picture whatever the galaxy was before, and none where the picture would not be this galaxy', () => {
  setLook6(true);
  try {
    let worked = designSet(designSet(designSet(designSet(fresh(), 'bar', 0), 'bar', 1), 'warp', 6), 'lop', 0.3); worked = designSet(worked, 'halo', 3);
    for (const st of STARTS) for (const d of [fresh(), worked]) assert.equal(startPicture(asG(applyStart(d, st))), startPictureFile(st.id), st.id);
    const m51 = STARTS.find((s) => s.id === 'm51')!, d = applyStart(fresh(), m51);
    assert.equal(startPicture(asG(applyStart({ ...fresh(), locked: ['winding'] }, m51))), null, 'a locked dial');
    assert.equal(startPicture(asG(designSet(d, 'winding', 30))), null, 'a dial moved since'); assert.equal(startPicture(asG(addRing(d, 1))), null, 'a ring');
    assert.equal(startPicture(asG(d, { appearance: { exposure: 1, dust: 2, gas: 1, young: 1, core: 1, stars: 1, background: 1, glow: 1 } })), null, 'a look of its own');
    assert.equal(startPicture(asG(fresh())), null, 'no start'); assert.equal(startPicture({ ...asG(d), kind: 'milkyway' }), null);
    // (one that the look before draws has no picture of the new one)
    setLook6(false); assert.equal(startPicture(asG(d)), null);
  } finally { setLook6('shipped'); }
});
