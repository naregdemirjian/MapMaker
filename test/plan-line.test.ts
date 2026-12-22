// What a line drawn on the map in Plan is (D662, D668): judged on a small invented picture, in pixels.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrowOf, bowOf, FREE, judgeLine, lengthOf, nearLine, type LandAt, type Pt } from '../src/domain/plan-line.ts';

/** Sea all round; A from 100 to 300, B beside it to 500 (both 100 to 400 high), land of no one from 600 to 800. */
const at: LandAt = (x, y) => (y < 100 || y >= 400 ? '' : x >= 100 && x < 300 ? 'A' : x >= 300 && x < 500 ? 'B' : x >= 600 && x < 800 ? FREE : '');
/** A line drawn by hand: a point every few pixels, a little unsteady. */
function drawn(points: Pt[], step = 4): Pt[] {
  const out: Pt[] = [];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step);
    for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n + Math.sin(out.length * 1.7), a[1] + ((b[1] - a[1]) * k) / n + Math.cos(out.length * 2.3)]);
  }
  out.push(points[points.length - 1]);
  return out;
}

test('from edge to edge of a country: a border, its ends led to the edge when they stop a little short or run a little past', () => {
  for (const [a, b] of [[[90, 250], [310, 250]], [[110, 250], [290, 250]], [[70, 250], [325, 250]], [[200, 90], [200, 410]]] as Array<[Pt, Pt]>) {
    const g = judgeLine(drawn([a, b]), at);
    assert.equal(g.kind, 'border', `${a} to ${b}`);
    if (g.kind !== 'border') return;
    assert.deepEqual(g.lands, ['A']);
    const [r] = g.runs;
    assert.notEqual(at(...g.line[r.from - 1]), 'A');
    assert.notEqual(at(...g.line[r.to]), 'A');
  }
  const both = judgeLine(drawn([[90, 200], [510, 260]]), at);
  assert.deepEqual(both.kind === 'border' && both.lands, ['A', 'B']);
  const free = judgeLine(drawn([[595, 200], [805, 260]]), at);
  assert.deepEqual(free.kind === 'border' && free.lands, [FREE]);
});

test('from deep in one country to deep in another, or over the sea: an arrow; hardly drawn: nothing', () => {
  for (const l of [[[200, 250], [400, 250]], [[200, 250], [700, 250]], [[20, 20], [500, 50]], [[150, 250], [250, 250]]] as Pt[][]) assert.equal(judgeLine(drawn(l), at).kind, 'arrow', JSON.stringify(l));
  assert.equal(judgeLine([[200, 250], [212, 250]], at).kind, 'none');
  assert.equal(judgeLine([[200, 250]], at).kind, 'none');
});

test('from sea to sea over land: a border also over a narrow neck, and from further out the more land it crosses; past an island on its way, an arrow', () => {
  const wide = (n: number): LandAt => (x) => (x >= 200 && x < 200 + n ? FREE : ''), kind = (n: number, a: number, b: number) => judgeLine(drawn([[a, 250], [b, 250]]), wide(n)).kind;
  assert.equal(kind(40, 172, 268), 'border');
  assert.equal(kind(40, 100, 300), 'arrow');
  assert.equal(kind(200, 100, 480), 'border');
  assert.equal(kind(200, -60, 480), 'arrow');
  assert.equal(kind(1500, -60, 1750), 'border');
});

test('an arrow made a border by hand goes straight on to the edges', () => {
  const g = judgeLine(drawn([[150, 250], [250, 250]]), at, { sure: true });
  assert.equal(g.kind, 'border');
  if (g.kind === 'border') { assert.ok(g.line[0][0] < 100); assert.ok(g.line[g.line.length - 1][0] > 300); }
});

test('a line that comes back to where it began: a country\'s outline', () => {
  const round = (cx: number, cy: number, r: number, till = 1): Pt[] => Array.from({ length: 80 }, (_, i) => [cx + r * Math.cos((i / 79) * 2 * Math.PI * till), cy + r * Math.sin((i / 79) * 2 * Math.PI * till)] as Pt);
  assert.equal(judgeLine(round(300, 250, 60), at).kind, 'ring');
  assert.equal(judgeLine(round(300, 250, 60, 0.97), at).kind, 'ring', 'nearly closed');
  assert.notEqual(judgeLine(round(300, 250, 60, 0.6), at).kind, 'ring', 'half a circle');
  assert.notEqual(judgeLine([...drawn([[150, 250], [250, 250]]), ...drawn([[250, 252], [150, 252]])], at).kind, 'ring', 'there and back holds nothing');
});

test('an arrow passes the middle of the line it was drawn by', () => {
  const l = drawn([[0, 0], [50, 60], [100, 0]]), a = arrowOf(l), bow = bowOf(a.from, a.bend, a.to), mid = bow[bow.length >> 1];
  assert.deepEqual([a.from, a.to], [l[0], l[l.length - 1]]);
  assert.ok(Math.hypot(mid[0] - 50, mid[1] - 60) < 6);
  assert.ok(nearLine(bow, mid[0] + 3, mid[1]) < 4);
  assert.ok(lengthOf(bow) > 100);
});
