// Disasters on the globe (D13010): what of ours is under way is told to the globe beside Borders' Play, and a picture
// of the map for the globe is drawn as the working map has it at that moment.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as draw from '../src/render-engine/disaster-draw.ts';
import { drawnWithLooks, looksKey, looksMoment, looksUnderWay } from '../src/ui/disaster-globe.ts';
import { mapNext } from '../src/ui/globe-boxes.ts';
import { STRIKE_SECONDS } from '../src/domain/disaster-looks.ts';

test('the globe is told when a look runs on the screen clock, and no longer when it is over', () => {
  assert.equal(looksUnderWay(), false);
  assert.equal(looksMoment(), null);
  const now = performance.now();
  draw.playLooks(['a'], now - 2000);
  assert.equal(looksUnderWay(), true);
  const m = looksMoment()!;
  assert.ok(m && Math.abs(m.at - now) < 500);
  // Each moment is a key of its own: the picture is drawn again; with nothing running and nothing tried the key is as before this.
  assert.match(looksKey(m), /^\|looks-\d+$/);
  assert.notEqual(looksKey({ at: m.at + 16 }), looksKey(m));
  draw.playLooks(['a'], now - (STRIKE_SECONDS + 1) * 1000);
  assert.equal(looksUnderWay(), false);
  assert.equal(looksMoment(), null);
  assert.equal(looksKey(null), '');
});

test('a picture for the globe is drawn at the moment taken, whatever clock it brings; with Play its clock is kept', () => {
  const now = performance.now();
  draw.playLooks(['b'], now);
  // Three seconds into its play at the moment taken, however long the drawing comes after.
  assert.equal(drawnWithLooks({ at: now + 3000 }, false, () => draw.liveSeconds('b')), 3);
  assert.equal(drawnWithLooks({ at: now + 3000 }, false, () => drawnWithLooks({ at: now + 5000 }, false, () => draw.liveSeconds('b'))), 5);
  // Outside such a picture the clock is the wall again.
  assert.ok(draw.liveSeconds('b') < 1);
  // While History plays borders the picture keeps that clock (the flat map does): nothing of ours is set.
  assert.ok(drawnWithLooks({ at: now + 3000 }, true, () => draw.liveSeconds('b')) < 1);
  draw.playLooks(['b'], now - 1e6);
  assert.equal(draw.looksPlaying(), false);
});

test('a look tried and seconds held change the picture key, so the globe draws again; the rule for the next picture sees it', () => {
  const k0 = looksKey(null);
  draw.previewLooks({ ids: ['x'], change: { appearance: 'realistic' } });
  const k1 = looksKey(null);
  assert.notEqual(k1, k0);
  draw.previewLooks(null);
  const k2 = looksKey(null);
  assert.notEqual(k2, k1);
  draw.holdLooksAt(3);
  assert.notEqual(looksKey(null), k2);
  draw.holdLooksAt(null);
  const base = 'p|1|1|main|s|10|0', drawn = `${base}${k2}|map`, now = `${base}${looksKey(null)}|map`;
  assert.equal(mapNext({ now, world: drawn, view: '', moves: false, close: false, held: false }), 'world');
  assert.equal(mapNext({ now, world: now, view: '', moves: false, close: false, held: false }), 'done');
  // While ours play close in, what is in view is drawn alone, quickly; held by the hand, nothing.
  const play = `${base}${looksKey({ at: 5 })}|map`;
  assert.equal(mapNext({ now: play, world: now, view: now, moves: true, close: true, held: false }), 'view');
  assert.equal(mapNext({ now: play, world: now, view: now, moves: true, close: true, held: true }), 'wait');
});
