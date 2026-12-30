// How fast a graphics card is told to be, by which a moved galaxy's 2D map is drawn anew in every frame or its ground goes as a
// picture (D3062): a card that was asleep, or busy with something else, is not taken for a slow one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CardPace } from '../src/space/galaxy-map-pace.ts';

const PIXELS = 1916 * 1118, FRAME = 13;
/** A card and the map moved on it, as galaxy-map-view.ts goes by it: `takes` is how many milliseconds a million pixels take, in the so-manieth frame of a movement and at a time. */
function screen(soft: boolean, takes: (frame: number, now: number) => number) {
  const pace = new CardPace(soft); let now = 1000;
  return {
    pace, rest: (ms: number): void => { now += ms; if (pace.times(PIXELS, now)) pace.tells(PIXELS, (takes(0, now) * PIXELS) / 1e6); now += 400; },
    /** Moved for so many frames: which of them were drawn as they are (the others show a kept picture, and draw a strip of it). */
    moved: (frames: number): boolean[] => Array.from({ length: frames }, (_, i) => {
      const whole = ((pace.ms ?? 0) * PIXELS) / 1e6 <= FRAME || pace.again(), n = whole ? PIXELS : 9e4, ms = (takes(i, now) * n) / 1e6; if (pace.times(n, now)) pace.tells(n, ms); now += Math.max(1000 / 60, ms + 6); return whole;
    }),
  };
}
const sum = (l: readonly boolean[]): number => l.filter(Boolean).length;

test('a card that is quick but asleep when a movement begins: the map is drawn as it is, but for half a second at the most', () => {
  // (twenty times as slow at first and after every rest, for so many frames; the first drawing of all makes the program too)
  for (const wakes of [2, 5, 9, 20]) {
    let first = true; const s = screen(false, (i) => { const k = first ? 90 : i < wakes ? 20 : 1; first = false; return 3 * k; }); s.rest(0); s.rest(300); assert.equal(s.pace.ms, null, 'nothing is told by what it does out of its sleep');
    const one = s.moved(150); assert.ok(sum(one) >= (wakes > 5 ? 118 : 150), `awake after ${wakes}: ${sum(one)} of 150`); assert.ok(one.slice(40).every(Boolean)); assert.ok(s.pace.ms! < 4);
    for (let k = 0; k < 6; k++) { s.rest(3000); assert.equal(sum(s.moved(150)), 150, 'and so it stays'); }
  }
});

test('a card that was busy for the whole of a movement is found out in the next', () => {
  const s = screen(false, (_, now) => (now < 4500 ? 40 : 3)); s.moved(25); assert.ok(s.pace.ms! > 30); s.rest(3000); const next = s.moved(150); assert.ok(next.slice(40).every(Boolean)); assert.ok(sum(next) >= 118);
});

test('a drawing that waited for something else the card was at tells little: the best of the last six counts', () => {
  const p = new CardPace(false); for (const ms of [40, 6, 40]) p.tells(PIXELS, ms); const best = p.ms!; assert.ok(Math.abs(best - 6e6 / PIXELS) < 1e-9); for (let i = 0; i < 4; i++) p.tells(PIXELS, 50); assert.equal(p.ms, best); p.tells(PIXELS, 50); assert.ok(p.ms! > 18, 'six in a row: it has become slow');
});

test('a card that is slow: known after six frames, tried again ever more seldom, two frames each time', () => {
  const s = screen(false, () => 30), one = s.moved(2000), at = one.flatMap((w, i) => (w && i >= 6 ? [i] : [])); assert.deepEqual(one.slice(0, 8), [true, true, true, true, true, true, false, false]);
  assert.equal(at.length, 8, `${at.join()}`); for (let k = 0; k < 8; k += 2) assert.equal(at[k + 1], at[k] + 1); assert.ok(at[2] - at[0] < at[4] - at[2] && at[4] - at[2] < at[6] - at[4]); s.rest(4000); assert.ok(sum(s.moved(1000)) <= 2);
});

test('a card that is busy for a long time after a map is opened is not held for slow for good', () => {
  const s = screen(false, (_, now) => (now < 12000 ? 40 : 3)); s.moved(300); assert.ok(s.pace.ms! > 30); for (let k = 0; k < 4 && s.pace.ms! > 30; k++) { s.rest(3000); s.moved(200); } assert.ok(s.pace.ms! < 4); s.rest(3000); assert.equal(sum(s.moved(150)), 150);
});

test('a frame that was to be tried and was not timed is not tried for ever', () => {
  const p = new CardPace(false); for (let i = 0; i < 3; i++) p.tells(PIXELS, 80); let n = 0; for (let i = 0; i < 1000; i++) n += Number(p.again()); assert.equal(n, 8);
});

test('without a card: the first two drawings tell, then two of every 24, as before; none is tried', () => {
  const p = new CardPace(true), was = { n: 0, took: [] as number[] }; let now = 0;
  for (let i = 0; i < 400; i++) { const n = [PIXELS, 9e4, 5e5][i % 3], timed = p.times(n, now += i % 50 ? 17 : 900); assert.equal(timed, n > 2e5 && was.n++ % 24 < 2, `${i}`); if (timed) { const ms = 20 + ((i * 7) % 11); p.tells(n, ms); was.took = [...was.took, (ms * 1e6) / n].slice(-3); } assert.equal(p.ms, was.took.length ? Math.min(...was.took) : null); assert.equal(p.again(), false); }
});
