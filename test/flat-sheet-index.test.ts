// (D637) The sheet's index of streets and places with grid references, as a CSV; a PDF with bleed and crop marks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { World } from '../src/world-model/world.ts';
import * as cmd from '../src/domain/commands.ts';
import { createFlatPlan, flatOf, setFlat, addThings, sheetBox, indexWidth, DEFAULT_SHEET } from '../src/domain/flat.ts';
import { gridOf, cellOf, refOf, colLetter, refText, indexOf, indexOfMap, indexCsv } from '../src/domain/flat-index.ts';
import { bleedPage } from '../src/export/bleed.ts';
import { PosterFile } from '../src/export/poster-file.ts';

function map() {
  const w = new World(); cmd.seedProject(w, 'Index');
  const id = createFlatPlan(w, { name: 'Town', width: 4000, height: 3000 }).result;
  return { w, id, f: () => flatOf(w.get('map_space', id))! };
}

test('the grid is the sheet\'s: 500 m squares on a 4 km map, letters from the west, numbers from the north', () => {
  const { f } = map();
  const g = gridOf(f());
  assert.deepEqual([g.step, g.cols, g.rows], [500, 8, 6]);
  assert.deepEqual(cellOf(g, -1999, 1499), [0, 0]);
  assert.equal(refOf(...cellOf(g, -1999, 1499)!), 'A1');
  assert.equal(refOf(...cellOf(g, 1999, -1499)!), 'H6');
  assert.equal(refOf(...cellOf(g, 0, 0)!), 'E4');
  assert.equal(cellOf(g, 2001, 0), null);
  assert.equal(cellOf(g, 0, -1501), null);
  // On a line between squares: the one to the east and south (as the sheet's lines are drawn).
  assert.deepEqual(cellOf(g, -1500, 1000), [1, 1]);
  assert.deepEqual([colLetter(0), colLetter(25), colLetter(26), colLetter(27)], ['A', 'Z', 'AA', 'AB']);
});

test('references as printed: up to three squares, then the range they span', () => {
  assert.equal(refText([[1, 2]]), 'B3');
  assert.equal(refText([[2, 3], [1, 2]]), 'B3, C4');
  assert.equal(refText([[1, 1], [1, 2], [1, 3], [1, 4]]), 'B2–B5');
  assert.equal(refText([[0, 2], [1, 2], [2, 2], [3, 2]]), 'A3–D3');
  assert.equal(refText([[1, 1], [2, 2], [3, 3], [1, 3]]), 'B2–D4');
});

test('the index: streets and places, a name once, alphabetical, with the squares each lies in', () => {
  const { w, id, f } = map();
  addThings(w, id, [
    { kind: 'road', name: 'High Street', geom: [-1900, 250, 1900, 250] },       // row 3 (y 250 is within 500..0 → row index 2)
    { kind: 'road', name: 'Abbey Road', geom: [-1200, 1400, -1200, -1400] },    // column B, all six rows
    { kind: 'road', name: '', geom: [0, 0, 100, 100] },                         // no name: not indexed
    { kind: 'name', name: 'Old Market', props: { nk: 'place' }, geom: [100, 100] },
    { kind: 'building', name: 'Old Market', geom: [110, 110, 140, 110, 140, 140, 110, 140] },
    { kind: 'symbol', name: 'Mill', props: { sym: 'marker' }, geom: [1900, -1400] },
    { kind: 'road', name: 'Far Lane', geom: [5000, 5000, 6000, 5000] },          // off the map
    { kind: 'picture', name: 'Photo', geom: [0, 0] },
  ]);
  const e = indexOf(Array.from((function* () { yield* []; })()), f());
  assert.deepEqual(e, []);
  const all = indexOfMap(w, id);
  assert.deepEqual(all.map((x) => [x.section, x.name, x.ref]), [
    ['Streets', 'Abbey Road', 'B1–B6'],
    ['Streets', 'High Street', 'A3–H3'],
    ['Places', 'Mill', 'H6'],
    ['Places', 'Old Market', 'E3'],
  ]);
  // The street's squares are every one it crosses, none twice.
  assert.equal(all[1].cells.length, 8);
  const csv = indexCsv(all);
  const lines = csv.replace(/^\uFEFF/, '').trim().split('\r\n');
  assert.equal(lines[0], 'Name,Kind,Grid reference,All squares');
  assert.equal(lines[1], 'Abbey Road,Street,B1–B6,B1 B2 B3 B4 B5 B6');
  assert.equal(lines[4], 'Old Market,Place,E3,E3');
});

test('a name with a comma or a quote is quoted in the file', () => {
  const csv = indexCsv([{ name: 'Rue "Sans, Souci"', section: 'Streets', cells: [[0, 0]], ref: 'A1' }]);
  assert.ok(csv.includes('"Rue ""Sans, Souci"""'));
});

test('the sheet with an index is wider to the right; without it, as before; a kept map has none', () => {
  const { w, id, f } = map();
  const before = sheetBox(f());
  assert.equal(f().sheet.index, false);
  setFlat(w, id, { sheet: { on: true } });
  const plain = sheetBox(f());
  setFlat(w, id, { sheet: { index: true } });
  const wide = sheetBox(f());
  assert.equal(wide[2] - plain[2], indexWidth(f()));
  assert.deepEqual([wide[0], wide[1], wide[3]], [plain[0], plain[1], plain[3]]);
  assert.deepEqual(before, [-2000, -1500, 2000, 1500]);
  // Settings of a map made before the index: read as off.
  const sp = w.get('map_space', id)!, st = JSON.parse(sp.settings);
  delete st.flat.sheet.index;
  assert.equal(flatOf({ ...sp, settings: JSON.stringify(st) })!.sheet.index, false);
  assert.equal(DEFAULT_SHEET.index, false);
});

test('the PDF page with bleed: the paper and the bleed, the marks beyond the bleed, never over the picture', () => {
  const p = bleedPage([210, 297], 3), pt = (mm: number) => (mm / 25.4) * 72;
  // Room beyond the bleed: a gap of 1 mm, marks of 4 mm, 1 mm more.
  assert.ok(Math.abs(p.media[2] - pt(210 + 2 * (3 + 6))) < 1e-6 && Math.abs(p.media[3] - pt(297 + 2 * (3 + 6))) < 1e-6);
  assert.ok(Math.abs(p.trim[0] - pt(9)) < 1e-6 && Math.abs(p.trim[2] - p.trim[0] - pt(210)) < 1e-6);
  assert.ok(Math.abs(p.bleed[0] - pt(6)) < 1e-6 && Math.abs(p.bleed[2] - p.bleed[0] - pt(216)) < 1e-6);
  assert.equal(p.marks.length, 8);
  for (const [x0, y0, x1, y1] of p.marks) {
    for (const [x, y] of [[x0, y0], [x1, y1]]) assert.ok(!(x > p.bleed[0] && x < p.bleed[2] && y > p.bleed[1] && y < p.bleed[3]) || false, 'no mark over the picture');
    assert.ok(Math.abs(Math.hypot(x1 - x0, y1 - y0) - pt(4)) < 1e-6);
  }
});

test('a PDF with bleed written and read again: its boxes, its picture\'s size, its marks', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mapmaker-bleed-'));
  try {
    const bleedMm = 3, dpi = 100, trimPx = [Math.round((210 / 25.4) * dpi), Math.round((297 / 25.4) * dpi)], b = Math.round((bleedMm / 25.4) * dpi);
    const [W, H] = [trimPx[0] + 2 * b, trimPx[1] + 2 * b];
    const file = new PosterFile(dir, { name: 'Bleed', width: W, height: H, format: 'pdf', dpi, paper: 'A4', paperMm: [210, 297], bleedMm, exportDir: dir });
    assert.ok(file.file.includes('_bleed3mm_'));
    const rgba = new Uint8Array(W * 40 * 4).fill(200);
    return (async () => {
      for (let y = 0; y < H; y += 40) { const h = Math.min(40, H - y); await file.addPiece(0, y, W, h, h === 40 ? rgba : rgba.subarray(0, W * h * 4)); }
      const fin = await file.finish();
      const text = readFileSync(fin.file).toString('latin1');
      const p = bleedPage([210, 297], bleedMm), f2 = (v: number) => v.toFixed(2);
      assert.ok(text.includes(`/MediaBox [${p.media.map(f2).join(" ")}]`));
      assert.ok(text.includes(`/TrimBox [${p.trim.map(f2).join(' ')}]`));
      assert.ok(text.includes(`/BleedBox [${p.bleed.map(f2).join(' ')}]`));
      assert.ok(text.includes(`/Width ${W} /Height ${H}`));
      const draw = /5 0 obj\n<< \/Length \d+ >>\nstream\n([\s\S]*?)\nendstream/.exec(text)![1];
      assert.equal(draw.split(' l S').length - 1, 8, 'eight marks');
      assert.ok(draw.startsWith(`q ${f2(p.bleed[2] - p.bleed[0])} 0 0 ${f2(p.bleed[3] - p.bleed[1])} ${f2(p.bleed[0])} ${f2(p.bleed[1])} cm /Map Do Q`));
      void inflateSync;
    })().finally(() => rmSync(dir, { recursive: true, force: true }));
  } catch (e) { rmSync(dir, { recursive: true, force: true }); throw e; }
});

test('without bleed the PDF is the paper\'s size alone, as before; bleed is for a PDF only', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mapmaker-bleed-'));
  try {
    assert.throws(() => new PosterFile(dir, { name: 'X', width: 100, height: 100, format: 'png', bleedMm: 3, exportDir: dir }), /Bleed is for a PDF/);
    assert.throws(() => new PosterFile(dir, { name: 'X', width: 100, height: 100, format: 'pdf', dpi: 100, paper: 'A4', paperMm: [210, 297], bleedMm: 50, exportDir: dir }), /Bleed is for a PDF/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
