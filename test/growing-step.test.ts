// (D8041) A step of Undo that goes on being made for a while: its pieces are saved as parts of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ProjectDb } from '../src/server/db.ts';
import { marksOf } from '../src/server/online.ts';
import { World } from '../src/world-model/world.ts';
import type { RowDiff } from '../src/world-model/schema.ts';
import { seedProject, run } from '../src/domain/commands.ts';
import { createFlatPlan } from '../src/domain/flat.ts';

const square = (space: string, i: number, data: string) => ({ id: `${space}:${i}:0`, space_id: space, i, j: 0, head: '{}', data });
function begin() {
  const dir = mkdtempSync(join(tmpdir(), 'grow-')), db = ProjectDb.open(dir), w = new World();
  // (The world here and the file go on side by side, as the app and its service do.)
  const save = (r: { label: string; diffs: RowDiff[] }, to?: number | null) => db.commit(r.label, r.diffs, null, false, to);
  save(seedProject(w, 'Grow') as unknown as { label: string; diffs: RowDiff[] });
  const made = createFlatPlan(w, { name: 'Plan', width: 5000, height: 4000 }); save(made);
  const put = (i: number, data: string | null, label = 'Build') => run(w, label, (tx) => { const s = square(made.result, i, data ?? ''), had = tx.world.get('flat_chunk', s.id); if (data === null) tx.remove('flat_chunk', s.id); else if (had) tx.update('flat_chunk', s); else tx.insert('flat_chunk', s); });
  const back = (r: ReturnType<ProjectDb['undo']>) => { w.applyDiffs(r!.diffs); return r!; };
  const alike = () => { const of = (rows: Iterable<{ id: string; data: string }>) => [...rows].map((r) => `${r.id}=${r.data}`).sort(); assert.deepEqual(of(w.all('flat_chunk')), of(db.db.prepare('SELECT id, data FROM flat_chunk').all() as Array<{ id: string; data: string }>)); return w.all('flat_chunk').length; };
  return { dir, db, w, save, put, back, alike, end: () => { db.close(); rmSync(dir, { recursive: true, force: true }); } };
}

test('one Undo takes back a step with all its later pieces, one Redo brings them', () => {
  const { db, dir, save, put, back, alike, end } = begin();
  try {
    const first = save(put(1, 'a'), null), seq = first.wrote!, mark = marksOf(dir).mark;
    assert.equal(first.undoSeq, seq);
    for (let i = 2; i < 6; i++) assert.equal(save(put(i, `p${i}`), seq).wrote, seq);
    assert.equal(save(put(1, 'a, again'), seq).wrote, seq);
    assert.equal(db.journalState().head, seq);
    assert.notEqual(marksOf(dir).mark, mark, 'a piece is a change of the project');
    const r = back(db.undo());
    assert.equal(r.label, 'Build'); assert.equal(alike(), 0);
    assert.ok(r.diffs.every((d) => d.after || !(d.before as unknown as { data: string }).data), 'what goes is only named');
    back(db.redo()); assert.equal(alike(), 5);
    back(db.undo()); assert.equal(alike(), 0);
    // A new step after the Undo: the pieces go with the step they were part of.
    save(put(9, 'other', 'Other'));
    assert.equal((db.db.prepare('SELECT COUNT(*) AS n FROM journal_more').get() as { n: number }).n, 0);
  } finally { end(); }
});

test('work done meanwhile keeps its own Undo; a piece on the same square is then a step of its own', () => {
  const { db, save, put, back, alike, end } = begin();
  try {
    const seq = save(put(1, 'a'), null).wrote!;
    save(put(2, 'b'), seq);
    save(put(20, 'mine', 'By hand'));
    assert.equal(save(put(3, 'c'), seq).wrote, seq, 'elsewhere: still the same step');
    const own = save(put(20, 'mine, and the city', 'Build'), seq).wrote!;
    assert.notEqual(own, seq);
    assert.equal(save(put(4, 'd'), own).wrote, own);
    assert.equal(back(db.undo()).label, 'Build'); assert.equal(alike(), 4);
    assert.equal(back(db.undo()).label, 'By hand'); assert.equal(alike(), 3);
    assert.equal(back(db.undo()).label, 'Build'); assert.equal(alike(), 0);
    for (let k = 0; k < 3; k++) back(db.redo());
    assert.equal(alike(), 5);
  } finally { end(); }
});

test('a piece leaves what Redo can bring back, unless it is about the same square', () => {
  const { db, save, put, back, alike, end } = begin();
  try {
    const seq = save(put(1, 'a'), null).wrote!;
    save(put(20, 'mine', 'By hand'));
    back(db.undo());
    save(put(2, 'b'), seq);
    assert.equal(db.journalState().redoLabel, 'By hand');
    back(db.redo()); assert.equal(alike(), 3);
    back(db.undo());
    save(put(20, 'the city', 'Build'), seq);
    assert.equal(db.journalState().canRedo, false);
    back(db.undo()); assert.equal(alike(), 0);
  } finally { end(); }
});
