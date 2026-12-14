// The years in which something on a flat map changes (D429): between two of them its pictures are kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World, Tx } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, addThings, eachThing, mapYears, standsIn, updateThing, type NewThing, type Thing } from '../src/domain/flat.ts';
import { chunksOf, chunkYears, headOf, yearBand } from '../src/domain/flat-chunks.ts';
import { FlatPainter } from '../src/render-engine/flat-draw.ts';

const box = (cx: number, cy: number) => [cx - 5, cy - 5, cx + 5, cy - 5, cx + 5, cy + 5, cx - 5, cy + 5];

test('the years of a square and of a map; the same band, the same things standing; pictures kept within a band', () => {
  const w = new World(); cmd.seedProject(w, 'Years');
  const id = createFlatPlan(w, { name: 'Town', width: 4000, height: 3000 }).result;
  assert.deepEqual(mapYears(w, id), []);
  const painter = new FlatPainter();
  painter.year = 1850;
  const none = painter.viewKey(w, id);
  painter.year = 1900;
  assert.equal(painter.viewKey(w, id), none, 'a map without years: the same in every year');
  const packed: NewThing[] = [];
  for (let k = 0; k < 300; k++) packed.push({ kind: 'building', props: { cls: 'house', ...(k % 3 === 0 ? { built: 1800 } : k % 3 === 1 ? { built: 1900, gone: 1950 } : {}) }, geom: box(-1500 + (k % 60) * 50, -900 + Math.floor(k / 60) * 400) });
  addThings(w, id, packed, 'Houses', { packed: true });
  const single = addThings(w, id, [{ kind: 'building', props: { cls: 'hall', built: 1875 }, geom: box(0, 1200) }, { kind: 'road', props: { cls: 'street', gone: 2000 }, geom: [-1000, 0, 1000, 0] }]).result;
  const squares = chunksOf(w, id);
  assert.ok(squares.length >= 4);
  for (const r of squares) { assert.deepEqual(chunkYears(r), [1800, 1900, 1950]); assert.deepEqual(headOf(r).ys, [1800, 1900, 1950]); }
  assert.deepEqual(mapYears(w, id), [1800, 1875, 1900, 1950, 2000]);
  assert.deepEqual([1700, 1799, 1800, 1874, 1875, 1899, 1900, 1949, 1950, 1999, 2000, 2500].map((y) => yearBand(mapYears(w, id), y)), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
  assert.equal(yearBand(mapYears(w, id), null), 0);
  // Within a band every thing stands or does not, alike.
  const things: Thing[] = []; eachThing(w, id, (t) => things.push(t));
  const standing = (y: number) => things.map((t) => (standsIn(t, y) ? '1' : '0')).join('');
  for (let y = 1750; y < 2050; y++) if (yearBand(mapYears(w, id), y) === yearBand(mapYears(w, id), y + 1)) assert.equal(standing(y), standing(y + 1), `nothing changes from ${y} to ${y + 1}`);
  assert.notEqual(standing(1899), standing(1900));
  // The pictures' key: the same within a band, another across one.
  const keyIn = (y: number) => { painter.year = y; return painter.viewKey(w, id); };
  assert.equal(keyIn(1901), keyIn(1949));
  assert.notEqual(keyIn(1949), keyIn(1950));
  assert.notEqual(keyIn(1874), keyIn(1875), 'a thing kept singly counts too');
  // A year changed: the map's years follow.
  updateThing(w, single[0], { props: { cls: 'hall', built: 1880 } });
  assert.deepEqual(mapYears(w, id), [1800, 1880, 1900, 1950, 2000]);
  // A square written before its head listed the years: they are read from its things.
  const tx = new Tx(w);
  for (const r of squares) { const h = { ...headOf(r) }; delete h.ys; tx.update('flat_chunk', { ...r, head: JSON.stringify(h) }); }
  tx.finish();
  for (const r of chunksOf(w, id)) { assert.equal(headOf(r).ys, undefined); assert.deepEqual(chunkYears(r), [1800, 1900, 1950]); }
  assert.deepEqual(mapYears(w, id), [1800, 1880, 1900, 1950, 2000]);
});
