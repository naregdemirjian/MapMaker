// The Galaxy Studio's bar of topics (D3027): each setting on one page, undo shows the page of what it took back, what Kind
// of galaxy moves with it and "Put those back", and the short words beside the dials' names.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GALAXY_OPTIONS, galaxyOption } from '../src/space/galaxy-options.ts';
import { designLock, designSet, designUnhand, designValue, newDesign, type GalaxyDesign } from '../src/space/galaxy-design.ts';
import { followKind, handOf, kindOf, workedOut } from '../src/space/galaxy-links.ts';
import { START_GROUPS } from '../src/space/galaxy-starts.ts';
import { dialShort, dialWord, galaxyDifferences, kindMoved, movedDials, putMovedBack, ringStep, strokeStep, topicKept, topicOfStep, TOPICS, TOPIC_DIALS } from '../src/ui/galaxy-studio-model.ts';
import { emptyUndo, record } from '../src/ui/undo.ts';
import type { GalaxySettings } from '../src/space/galaxy.ts';

const SIX: GalaxySettings = { kind: 'invented', seed: 7, systems: 600, arms: 4, pitch: 14, radiusLy: 50000, bar: true };
const fresh = (): GalaxyDesign => newDesign(SIX, 9);
const worked = (d: GalaxyDesign, k: string, v: number) => designSet(d, k, v, false);
const opt = (k: string) => galaxyOption(k)!;

test('every setting of the design is on one page, and on one alone; every page is in the bar', () => {
  const on = Object.values(TOPIC_DIALS).flat();
  assert.deepEqual([...on].sort(), GALAXY_OPTIONS.filter((o) => !o.at.startsWith('look.')).map((o) => o.key).sort());
  assert.deepEqual(TOPICS.flatMap((g) => g.topics.map((t) => t.id)).sort(), Object.keys(TOPIC_DIALS).sort());
});

test('undo shows the page of what it took back', () => {
  for (const [key, page] of [['size', 'whole'], ['bar', 'middle'], ['winding', 'arms'], ['start', 'arms'], ['lock-start', 'arms'], ['lock-around', 'around'], ['worked-stars', 'stars'], ['where', 'stars'], ['warp', 'side'], ['clusters', 'around'],
    ['little-littleCount', 'around'], ['ring-3-ringLight', 'rings'], [ringStep('add', 4), 'rings'], [ringStep('remove', 4), 'rings'], ['touch-add', 'paint'], [strokeStep(3), 'paint'], ['systems', 'map'], ['other-names', 'map'], ['from-start', 'start'], ['bring-back', 'start'], ['variation', 'variations'], ['put-back', 'whole'], ['details-disc', 'stars'], ['arm-name', 'arms'],
    ['name', undefined], ['start-again', undefined]] as const) assert.equal(topicOfStep(key), page, key);
  // A draft kept before the pages: its steps Shape and Extras.
  assert.deepEqual(['shape', 'extras', 'arms', 'map', 'start', undefined].map(topicKept), ['whole', 'rings', 'arms', 'map', 'start', 'whole']);
});

test('each stroke painted, each ring added or taken away is one step of Undo, however soon the next follows (D3030)', () => {
  // (three within a third of a second, as a quick hand paints them; a dial moved so is one step)
  const drawn = (key: (n: number) => string): number => { let u = emptyUndo<number>(); for (let n = 0; n < 3; n++) u = record(u, key(n), n, n + 1, () => 'a step', 1000 + 100 * n); return u.undo.length; };
  assert.equal(drawn(strokeStep), 3); assert.equal(drawn((n) => ringStep('add', n)), 3); assert.equal(drawn((n) => ringStep('remove', n)), 3); assert.equal(drawn(() => 'winding'), 1);
});

test('what the kind moved: named from where the dials stood when it began, put back by hand values, gone once the kind stands elsewhere', () => {
  const a = fresh(), b = followKind(a, 5, worked), c = followKind(b, 6, worked);
  const m1 = kindMoved(null, a, b), m2 = kindMoved(m1, b, c);
  assert.deepEqual(movedDials(m2, c).sort(), ['birth', 'middle', 'start', 'winding']);
  for (const k of movedDials(m2, c)) assert.equal(m2.before[k], designValue(a, opt(k)), `${k}: from before the first move`);
  const back = putMovedBack(m2, c);
  for (const k of ['birth', 'middle', 'start', 'winding'] as const) { assert.equal(designValue(back, opt(k)), designValue(a, opt(k)), k); assert.ok(handOf(back).has(k), `${k} set by hand`); }
  assert.equal(kindOf(back), 6, 'the kind stays where it was moved');
  assert.deepEqual(movedDials(m2, back), [], 'nothing left to put back');
  // The kind moves on: those put back stay; undone, there is nothing to say; a dial locked or set by hand was not moved.
  assert.equal(designValue(followKind(back, 7, worked), opt('winding')), designValue(a, opt('winding')));
  assert.deepEqual(movedDials(m2, a), []); assert.deepEqual(movedDials(m2, null), []); assert.deepEqual(movedDials(null, c), []);
  const locked = designLock(a, 'winding', true), l = followKind(locked, 6, worked);
  assert.ok(!movedDials(kindMoved(null, locked, l), l).includes('winding'));
  // Something else changed between: the next move of the kind counts from there.
  const other = designSet(c, 'size', 20000), on = followKind(other, 7, worked);
  assert.equal(kindMoved(m2, other, on).before.winding, designValue(c, opt('winding')));
  // Towards the ragged kinds Lopsided moves too, on the page of the kind itself.
  const im = followKind(a, 10, worked);
  assert.ok(movedDials(kindMoved(null, a, im), im).includes('lop') && TOPIC_DIALS.whole.includes('lop'));
  assert.equal(designValue(designUnhand(back, 'winding'), opt('winding')), designValue(a, opt('winding'))); assert.notEqual(workedOut('winding', 6), designValue(a, opt('winding')));
});

test('the words beside a dial say what the whole words say, shorter; Undo keeps the whole ones', () => {
  for (const [k, v, short] of [['faint', 25, '25.0 · very faint'], ['halo', 1, '1.0 × · hardly seen'], ['halo', 3, '3.0 × · bright'], ['clusters', 150, '150 · like the Milky Way'], ['clusters', 0, 'none'], ['where', 0.04, 'crowded in the middle'], ['thick', 0.25, '25 % of the old stars · clear'], ['thick', 0.8, '80 % of the old stars · past nature'], ['kind', 5, dialWord('kind', 5)]] as const) assert.equal(dialShort(k, v), short);
  // (None longer than its row holds beside its name; measured in the app's letters, 12 px: some 46 letters together.)
  for (const o of GALAXY_OPTIONS.filter((x) => !x.at.startsWith('look.') && !['size', 'seed', 'systems', 'arms', 'winding', 'bar'].includes(x.key))) for (let i = 0; i <= 60; i++) {
    const v = o.log ? o.min * Math.pow(o.max / o.min, i / 60) : o.min + (i / 60) * (o.max - o.min);
    assert.ok(o.name.length + dialShort(o.key, v).length <= 47, `${o.name}: ${dialShort(o.key, v)}`);
  }
  const of = (d: GalaxyDesign): GalaxySettings => ({ ...SIX, v: 2, design: d });
  assert.match(galaxyDifferences(of(fresh()), of(designSet(fresh(), 'faint', 25))).join(), /very faint · 21 × fainter than most/);
});

test('the Start page shows every starting galaxy once', () => {
  assert.deepEqual(START_GROUPS.map((g) => g.name), ['Spirals', 'Smooth and lens-shaped', 'Lively', 'From the side', 'Faint', 'Beyond real galaxies'], 'the groups the page takes its cards from (START_CARDS, GalaxyStudio.tsx)');
});
