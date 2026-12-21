// The Galaxy Studio's links (step 7a, D912): the kind sets worked-out values of the dials it drives, leaves those set by
// hand or locked, and kept galaxies are drawn as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newDesign, designSet, designLock, designUnhand, designOf, shapeKeyOf, galaxyKeys, type GalaxyDesign } from '../src/space/galaxy-design.ts';
import { dialState, followKind, handOf, howCommon, kindBand, kindOf, middleShare, twinOf, workedOut, starsAndBirth, aboutWords, KIND_DEFAULT, GALAXY_TWINS } from '../src/space/galaxy-links.ts';
import { galaxyOption } from '../src/space/galaxy-options.ts';
import { studioShape } from '../src/space/galaxy-shape.ts';
import { existsSync, readFileSync } from 'node:fs';

const SIX = { seed: 4242, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };
const fresh = (): GalaxyDesign => newDesign(SIX, 7);
const worked = (d: GalaxyDesign, k: string, v: number) => designSet(d, k, v, false);
const opt = (k: string) => galaxyOption(k)!;

test('the kind\'s links follow real spirals: Sa a big middle and tight arms, Sd a small middle and loose arms; the default kind gives today\'s galaxy (D912)', () => {
  assert.equal(workedOut('winding', KIND_DEFAULT), 14, 'the New map page\'s winding');
  assert.equal(workedOut('middle', KIND_DEFAULT), 1, 'the middle as before');
  assert.equal(workedOut('start', KIND_DEFAULT), opt('start').default, 'the arms begin where they did');
  assert.ok(workedOut('winding', 1) <= 6 && workedOut('winding', 7) >= 28, 'L3: Sa ≈ 5°, Sd ≈ 29°');
  assert.ok(Math.abs(middleShare(1) - 0.25) < 1e-9 && Math.abs(middleShare(7) - 0.03) < 1e-9, 'L1: Sa 0.25, Sd 0.03');
  for (let t = 1; t < 7; t += 0.5) {
    assert.ok(workedOut('winding', t + 0.5) > workedOut('winding', t), 'more open with each kind');
    assert.ok(workedOut('middle', t + 0.5) < workedOut('middle', t), 'a smaller middle with each kind');
    const b = kindBand('winding', t)!;
    assert.ok(b[0] <= workedOut('winding', t) && workedOut('winding', t) <= b[1], 'the tick inside its pale band');
  }
  // A galaxy that does not say its kind is the kind its winding gives, and every dial is as worked out.
  const d = fresh();
  assert.equal(kindOf(d), KIND_DEFAULT);
  assert.deepEqual([...handOf(d)], []);
});

test('the kind moves only the dials neither set by hand nor locked; ↺ hands one back; locks and marks are kept with the design (D912)', () => {
  let d = fresh();
  d = followKind(d, 1, worked);
  assert.equal(d.dials.kind, 1);
  assert.equal(d.dials.winding, workedOut('winding', 1));
  assert.equal(d.dials.middle, workedOut('middle', 1));
  assert.deepEqual(d.hand, [], 'worked-out values are not set by hand');
  // The winding set by hand stays when the kind moves; the middle follows.
  d = designSet(d, 'winding', 30);
  assert.ok(d.hand.includes('winding'));
  d = followKind(d, 6, worked);
  assert.equal(d.dials.winding, 30);
  assert.equal(d.dials.middle, workedOut('middle', 6));
  const st = dialState(d, opt('winding'));
  assert.equal(st.hand, true);
  assert.equal(st.worked, workedOut('winding', 6));
  // ↺: the kind's value again.
  d = designUnhand(d, 'winding');
  d = worked(d, 'winding', workedOut('winding', kindOf(d)));
  assert.equal(d.dials.winding, workedOut('winding', 6));
  // Locked: the kind leaves it, and it counts as set by hand.
  d = designLock(d, 'middle', true);
  const m = d.dials.middle;
  d = followKind(d, 2, worked);
  assert.equal(d.dials.middle, m);
  assert.equal(d.dials.winding, workedOut('winding', 2));
  // Kept through the record's check.
  const back = designOf(JSON.parse(JSON.stringify(d)), SIX);
  assert.deepEqual([back.dials.kind, back.dials.middle, back.locked, back.hand], [2, m, ['middle'], []]);
  // A galaxy made before the links whose winding was set by hand: the first move of the kind leaves its middle as made.
  let old = fresh();
  old = designSet(old, 'middle', 2.5);
  delete old.dials.kind;
  old = { ...old, hand: [] };
  assert.ok(handOf(old).has('middle'));
  old = followKind(old, 5, worked);
  assert.equal(old.dials.middle, 2.5);
  assert.ok(old.hand.includes('middle'));
});

test('kept galaxies are drawn as before: a design without the kind or the middle keeps its keys and its middle; the kind alone changes no key (D912)', () => {
  const d = fresh(), g = { kind: 'invented' as const, ...SIX, v: 2 as const, design: d };
  const before = galaxyKeys(g);
  // (A design as made before step 7a: the same shape key whatever the kind; its middle as before.)
  assert.deepEqual(galaxyKeys({ ...g, design: { ...d, dials: { ...d.dials, kind: 5 } } }), before);
  assert.deepEqual(galaxyKeys({ ...g, design: { ...d, dials: { ...d.dials, middle: 1 } } }), before);
  assert.equal(studioShape(d).bulge, 50000 * 0.045);
  assert.notEqual(shapeKeyOf({ ...g, design: { ...d, dials: { ...d.dials, middle: 2 } } }), shapeKeyOf(g));
  assert.ok(Math.abs(studioShape({ ...d, dials: { ...d.dials, middle: 4 } }).bulge - 50000 * 0.045 * 2) < 1e-9, 'the middle\'s size as the square root of its light');
  // (An older galaxy brought into the studio draws neither: they are kept only for the studio's shape.)
  const older = newDesign(SIX, 7, 0);
  assert.equal(designOf({ ...older, dials: { ...older.dials, kind: 2, middle: 3 } }, SIX).dials.middle, undefined);
});

test('What it is: how common from the bands, a real galaxy like it with its photograph and credit, stars and new suns a year (D912)', () => {
  const opts = ['middle', 'size', 'arms', 'winding'].map(opt);
  let d = fresh();
  assert.equal(howCommon(d, opts).word, 'common');
  d = designSet(d, 'winding', 35);
  assert.equal(howCommon(d, opts).word, 'uncommon');
  d = designSet(d, 'arms', 8);
  assert.equal(howCommon(d, opts).word, 'rare');
  d = designSet(d, 'middle', 4.5);
  assert.equal(howCommon(d, opts).word, 'not seen in nature');
  assert.equal(twinOf(fresh()).key, 'ngc1300', 'barred: NGC 1300');
  const unbarred = designSet(fresh(), 'bar', 0);
  assert.equal(twinOf(followKind(unbarred, 1, worked)).key, 'm81');
  assert.equal(twinOf(followKind(unbarred, 3, worked)).key, 'm51');
  assert.equal(twinOf(followKind(unbarred, 5, worked)).key, 'ngc4414');
  assert.equal(twinOf(followKind(unbarred, 7, worked)).key, 'm101');
  // Each photograph is in the app with its credit, as in the list of datasets.
  const sets = JSON.parse(readFileSync('data/datasets.json', 'utf8')) as Array<{ id: string; credit: string }>;
  const hubble = sets.find((x) => x.id === 'hubble-galaxies')!, faint = sets.find((x) => x.id === 'faint-galaxies')!;
  for (const t of GALAXY_TWINS) {
    // (D920: Malin 1 without a photograph.)
    if (!t.file) { assert.equal(t.key, 'malin1'); continue; }
    assert.ok(existsSync(t.file), t.file);
    assert.ok(hubble.credit.includes(t.credit) || faint.credit.includes(t.credit), `${t.name}: credited`);
  }
  const sb = starsAndBirth(fresh());
  assert.ok(sb.stars > 1e11 && sb.stars < 3e11 && sb.suns > 1 && sb.suns < 2.5, 'about the Milky Way\'s');
  assert.equal(aboutWords(2e11), 'about 200 billion');
  assert.equal(aboutWords(1.7), 'about 1.7');
});
