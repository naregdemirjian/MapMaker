// (D636) Story line step 6: time down the page, and wrapped onto rows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { run } from '../src/domain/commands.ts';
import * as cmd from '../src/domain/commands.ts';
import { storySettings, saveStory, withDirection, withWrap } from '../src/domain/story.ts';
import { RECIPES } from '../src/domain/story-recipes.ts';
import { rowBreaks, makeTurn, pageRowWidth, turnBox } from '../src/ui/story-turn.ts';
import { layoutStoryline, labelRect, type SLEvent } from '../src/ui/storyline-layout.ts';

const project = () => { const w = new World(); cmd.seedProject(w, 'Turned'); return w; };

test('kept story lines stay across and unwrapped; the settings are kept, and across or unwrapped leave nothing behind', () => {
  const w = project();
  const id = saveStory(w, null, (s) => s, 'x').result;
  const s0 = storySettings(w, id);
  assert.equal(s0.direction, undefined);
  assert.equal(s0.wrap, undefined);
  const old = w.get('story', id)!;
  run(w, 'old', (tx) => tx.update('story', { ...old, settings: JSON.stringify({ theme: 'paper', direction: 'sideways', wrap: 'yes' }) }));
  assert.equal(storySettings(w, id).direction, undefined);
  assert.equal(storySettings(w, id).wrap, undefined);
  saveStory(w, id, (s) => withWrap(withDirection(s, true), true), 'Story line downwards');
  const s1 = storySettings(w, id);
  assert.equal(s1.direction, 'down');
  assert.equal(s1.wrap, true);
  saveStory(w, id, (s) => withWrap(withDirection(s, false), false), 'Story line across');
  const raw = JSON.parse(w.get('story', id)!.settings);
  assert.equal('direction' in raw, false);
  assert.equal('wrap' in raw, false);
  // The metro chart wraps; the journeys chart runs down the page.
  assert.equal(RECIPES.find((r) => r.id === 'metro')!.make!({ eras: [] }).wrap, true);
  assert.equal(RECIPES.find((r) => r.id === 'journeys')!.make!({ eras: [] }).direction, 'down');
});

test('rows are cut where nothing straddles, as far along as the row allows; forced only where a row has no such place', () => {
  const blocked = [{ x0: 0, x1: 90 }, { x0: 140, x1: 260 }, { x0: 250, x1: 330 }, { x0: 380, x1: 900 }];
  const b = rowBreaks(0, 1000, 300, blocked);
  assert.equal(b[0], 0);
  assert.equal(b[b.length - 1], 1000);
  // The first row cannot end at 300 (inside 140..330): it ends before that stretch, at 138.
  assert.equal(b[1], 138);
  // The next: 138 + 300 = 438 is inside 380..900, which starts in its second half: cut before it.
  assert.equal(b[2], 378);
  // Then no free place: cut at full width.
  assert.equal(b[3], 678);
  for (let i = 1; i < b.length; i++) assert.ok(b[i] - b[i - 1] <= 300 + 1e-9 && b[i] > b[i - 1]);
  // Names above and below in turn overlap along the line: cut where fewest straddle (one, not two), furthest along.
  const chain = [{ x0: 0, x1: 120 }, { x0: 100, x1: 220 }, { x0: 200, x1: 320 }, { x0: 300, x1: 420 }, { x0: 400, x1: 520 }];
  assert.equal(rowBreaks(0, 520, 300, chain)[1], 298);
  // A side line straddled rather than a stop with its name: it only goes on in the next row.
  assert.equal(rowBreaks(0, 520, 300, [{ x0: 0, x1: 400, w: 1 }, { x0: 100, x1: 200, w: 4 }, { x0: 250, x1: 330, w: 4 }])[1], 248);
  // Short enough: one row.
  assert.deepEqual(rowBreaks(0, 200, 300, blocked), [0, 200]);
});

test('a place goes to its row and back; unwrapped it is left as it is', () => {
  const t = makeTurn(false, [0, 100, 250, 400], 80);
  assert.equal(t.rows, 3);
  assert.deepEqual(t.toFlat(130, 10), [30, 90]);
  assert.deepEqual(t.toScene(30, 90), [130, 10]);
  for (const [x, y] of [[5, 3], [99, 70], [100, 0], [399, 40]]) assert.deepEqual(t.toScene(...t.toFlat(x, y)), [x, y]);
  const one = makeTurn(true, null, 80);
  assert.deepEqual(one.toFlat(130, 10), [130, 10]);
  assert.equal(one.rows, 1);
});

test('on a page, the rows are as long as make the drawing nearest the page\'s shape', () => {
  // 6,000 long, rows 200 apart: across an A4 page (1.41) about 1,300 a row; upright (0.71) about 900.
  const across = pageRowWidth(6000, 200, 0, 297 / 210), upright = pageRowWidth(6000, 200, 0, 210 / 297);
  const shape = (w: number) => w / (Math.ceil(6000 / (w / 1.08)) * 200);
  assert.ok(Math.abs(Math.log(shape(across) / (297 / 210))) < 0.35, String(across));
  assert.ok(Math.abs(Math.log(shape(upright) / (210 / 297))) < 0.35, String(upright));
  assert.ok(upright < across);
});

test('down the page a name lies across the line as it is wide: the story line grows shorter along and wider across, names never meet', () => {
  const evs: SLEvent[] = Array.from({ length: 24 }, (_, i) => ({ id: `e${i}`, t0: 1000 + i * 3, t1: null, lines: ['a'], box: { w: 150, h: 34 } }));
  const o = { ruler: 'even' as const, step: 60, pxPerYear: 1, lines: ['a'], folded: new Set<string>() };
  const across = layoutStoryline(evs, o), down = layoutStoryline(evs.map((e) => ({ ...e, box: { w: e.box.h, h: e.box.w } })), { ...o, step: 30 });
  assert.ok(down.width < across.width, `${down.width} < ${across.width}`);
  const rs = down.stops.map(labelRect);
  for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
    const a = rs[i], b = rs[j];
    assert.ok(a.x1 <= b.x0 + 0.5 || b.x1 <= a.x0 + 0.5 || a.y1 <= b.y0 + 0.5 || b.y1 <= a.y0 + 0.5, `names ${i} and ${j} meet`);
  }
});

test('down the page a thing placed is upright from its place: its box turned about it', () => {
  const a = { x0: 100, y0: 50, x1: 300, y1: 130 }, d = turnBox(a, 100, 50);
  assert.deepEqual(d, { x0: 100, y0: 50, x1: 180, y1: 250 });
  // Words centred on their place: centred across the line down the page.
  assert.deepEqual(turnBox({ x0: 60, y0: 50, x1: 140, y1: 70 }, 100, 50), { x0: 100, y0: 10, x1: 120, y1: 90 });
});
