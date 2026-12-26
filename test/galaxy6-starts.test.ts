// The starting galaxies' pictures that come with the software (D3026; src/space/galaxy6-starts.ts): handed out only where one
// shows the galaxy asked for. (That every start has one, made from the numbers it has now: added with the last of them.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newDesign, designSet, summaryOf, type GalaxyDesign } from '../src/space/galaxy-design.ts';
import type { GalaxySettings } from '../src/space/galaxy.ts';
import { addRing } from '../src/space/galaxy-rings.ts';
import { applyStart, START_GROUPS } from '../src/space/galaxy-starts.ts';
import { startPicture, startPictureFile } from '../src/space/galaxy6-starts.ts';
import { setLook6 } from '../src/space/galaxy6-view-on.ts';

const STARTS = START_GROUPS.flatMap((g) => g.starts);
const fresh = (): GalaxyDesign => newDesign({ seed: 77, systems: 300, arms: 3, pitch: 20, radiusLy: 30000, bar: true }, 9);
const asG = (d: GalaxyDesign, more: Partial<GalaxySettings> = {}): GalaxySettings => ({ ...summaryOf(d), kind: 'invented', v: 2, design: d, ...more });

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
