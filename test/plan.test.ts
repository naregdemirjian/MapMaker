// (D667) The notes of a project's plan: kept, brought together, found, taken back (src/domain/plan.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_PLAN, NO_STEPS, backTo, bookToKeep, stepsWith, changeNote, endOfChange, isBlank, mergeBooks, noteAnswers, noteGlimpse, noteToWriteIn, readBook, removeNote, stepBack, stepped, withLine, writtenAt, type PlanBook, type PlanNote } from '../src/domain/plan.ts';

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime();
const write = (b: PlanBook, id: string, text: string, now: number) => changeNote(b, id, (n) => ({ ...n, text }), now, { space: 'earth', day: 440000, ms: 0 });
const last = (b: PlanBook) => b.notes[b.notes.length - 1];

test('an empty line waits at the end, is begun when first written on, and never comes twice', () => {
  const a = withLine(NO_PLAN, at(20, 9));
  assert.equal(a.notes.length, 1);
  assert.equal(withLine(a, at(20, 9)), a);
  const b = write(a, a.notes[0].id, 'The queen dies', at(22, 21, 40));
  assert.equal(b.notes[0].made, at(22, 21, 40));
  assert.deepEqual(b.notes[0].place, { space: 'earth', day: 440000, ms: 0 });
  // (Written on, it keeps when and where it was begun.)
  const c = changeNote(b, b.notes[0].id, (n) => ({ ...n, text: 'The queen dies in spring' }), at(23, 1), { space: 'moon', day: 1, ms: 0 });
  assert.equal(c.notes[0].made, at(22, 21, 40));
  assert.equal(c.notes[0].place!.space, 'earth');
  assert.equal(withLine(c, at(23, 1)).notes.length, 2);
  assert.equal(a.notes[0].text, '', 'the book before is as it was');
});

test('the cursor waits in the note in hand, or in a fresh line after half an hour or on a new day', () => {
  let b = withLine(NO_PLAN, at(22, 23));
  const id = last(b).id;
  b = withLine(write(b, id, 'words', at(22, 23)), at(22, 23));
  assert.equal(noteToWriteIn(b, id, at(22, 23, 20)), id);
  assert.equal(noteToWriteIn(b, id, at(22, 23, 40)), last(b).id);
  const c = write(b, id, 'more', at(22, 23, 50));
  assert.equal(noteToWriteIn(c, id, at(23, 0, 5)), last(b).id, 'after midnight');
});

test('two windows on one project: every note of both, each as changed last; one taken away stays away', () => {
  let b = withLine(NO_PLAN, at(22, 10));
  const one = last(b).id;
  b = withLine(write(b, one, 'one', at(22, 10)), at(22, 10));
  const two = last(b).id;
  b = write(b, two, 'two', at(22, 10, 1));
  const left = write(b, one, 'one, changed at the left', at(22, 10, 5));
  let right = removeNote(write(b, one, 'one, changed at the right', at(22, 10, 4)), two, at(22, 10, 6));
  right = withLine(right, at(22, 10, 7));
  right = withLine(write(right, last(right).id, 'three', at(22, 10, 7)), at(22, 10, 8));
  for (const m of [mergeBooks(left, right), mergeBooks(right, left)]) {
    assert.deepEqual(m.notes.map((n) => n.text), ['one, changed at the left', 'three', '']);
    assert.equal(m.gone[two], at(22, 10, 6));
  }
  // (Changed after it was taken away elsewhere: it lives.)
  assert.equal(mergeBooks(write(b, two, 'two, still wanted', at(22, 11)), right).notes.find((n) => n.id === two)?.text, 'two, still wanted');
});

test('what is kept can be read again; what cannot be read is left out, not the whole book', () => {
  let b = withLine(NO_PLAN, at(22, 10));
  b = withLine(write(b, last(b).id, 'words', at(22, 10)), at(22, 10));
  const kept = bookToKeep(b, at(22, 10));
  assert.equal(kept.notes.length, 1, 'the empty line is not kept');
  assert.deepEqual(readBook(JSON.parse(JSON.stringify(kept))), kept);
  const map = { space: 's', branch: 'main', layer: 'l', day: 3, ms: 0, lands: [{ id: 'c1', made: true, name: 'Urgench', colour: '#123456', land: [[0, 0, 10, 0, 10, 10]] }, { nothing: 1 }], words: [{ id: 'w1', at: [1, 2], text: 'His gold goes north' }, { id: 'w2', at: 'nowhere', text: '' }], arrows: [] };
  const r = readBook({ notes: [{ id: 'a', made: 5, text: 'x', map, events: [{ id: 'e', text: 'war', from: [1, 0] }, 7] }, null, { text: 'no id' }, { id: 'a', text: 'twice' }], gone: { z: 4, y: 'no' } });
  assert.equal(r.notes.length, 1);
  assert.equal(r.notes[0].map!.lands.length, 1);
  assert.equal(r.notes[0].map!.words.length, 1);
  assert.equal(r.notes[0].events!.length, 1);
  assert.deepEqual(r.gone, { z: 4 });
  for (const bad of [null, 3, 'x', [], { notes: 'x' }]) assert.deepEqual(readBook(bad), { v: 1, notes: [], gone: {} });
  // (Taken away long ago: forgotten.)
  assert.deepEqual(bookToKeep({ v: 1, notes: [], gone: { old: 0, new: at(22, 9) } }, at(22, 10)).gone, { new: at(22, 9) });
});

test('found by its words, the names on its map and its events, whatever the accents and capitals', () => {
  const n: PlanNote = { id: 'a', made: 0, edited: 0, text: 'Khwarazm breaks before anyone attacks it', map: { space: 's', branch: '', layer: 'l', day: 0, ms: 0, lands: [{ id: 'c', name: 'Ürgenç' }], words: [{ id: 'w', at: [0, 0], text: 'His gold goes north' }], arrows: [] }, events: [{ id: 'e', text: 'The queen marches', from: [1, 0] }] };
  for (const q of ['khwarazm', 'URGENC', 'gold north', 'queen', 'breaks marches', '']) assert.ok(noteAnswers(n, q), q);
  assert.ok(!noteAnswers(n, 'khwarazm otrar'));
  assert.match(noteGlimpse({ ...n, text: `${'long '.repeat(60)}caliph pays her` }, 'caliph'), /^….*caliph pays her/);
});

test('one line of steps back for everything: typing by its pauses, a note taken away, and forward again', () => {
  let b = withLine(NO_PLAN, 0), line = NO_STEPS, now = at(22, 10);
  const id = last(b).id;
  const type = (text: string, later: number) => { now += later; line = stepped(line, b, id, 'typing', now); b = write(b, id, text, now); };
  type('T', 0); type('Th', 100); type('The', 100);
  type('The queen', 2000);
  assert.equal(line.past.length, 2, 'typed in two goes');
  now += 5000; line = stepped(line, b, id, 'remove', now); b = removeNote(b, id, now);
  const back = () => { const r = stepBack(line, b, null)!; line = r.line; b = backTo(r.book, b, ++now); return r.at; };
  assert.equal(back(), id);
  assert.equal(b.notes[0].text, 'The queen');
  assert.equal(b.gone[id], undefined, 'no longer gone');
  assert.ok(mergeBooks({ v: 1, notes: [], gone: { [id]: now - 1 } }, b).notes.some((n) => n.id === id), 'and newer than its going');
  back(); assert.equal(b.notes[0].text, 'The');
  back(); assert.ok(isBlank(b.notes[0]));
  assert.equal(stepBack(line, b, null), null);
  for (let i = 0; i < 3; i++) { const r = stepBack(line, b, null, true)!; line = r.line; b = backTo(r.book, b, ++now); }
  assert.equal(b.notes.length, 0);
  assert.equal(stepBack(line, b, null, true), null);
  // (Something new written after a step back: what was taken back is no longer ahead.)
  back(); line = stepped(line, b, id, 'typing', now); assert.equal(line.future.length, 0);
});

test('a note emptied by hand is gone elsewhere too, but stays under the cursor here', () => {
  let b = withLine(NO_PLAN, at(22, 10));
  const id = last(b).id;
  b = write(b, id, 'words', at(22, 10));
  const there = bookToKeep(b, at(22, 10));
  b = write(b, id, '', at(22, 11));
  const kept = bookToKeep(b, at(22, 11));
  assert.equal(kept.notes.length, 0);
  assert.equal(mergeBooks(there, kept).notes.length, 0, 'gone in the other window');
  assert.equal(mergeBooks(b, kept).notes.length, 1, 'the line in hand stays');
  const again = write(b, id, 'other words', at(22, 12));
  assert.equal(mergeBooks(kept, bookToKeep(again, at(22, 12))).notes[0].text, 'other words');
});

test('a step back here never takes back what another window wrote meanwhile', () => {
  let b = withLine(NO_PLAN, 1), line = NO_STEPS;
  const mine = last(b).id;
  line = stepped(line, b, mine, 'typing', 10);
  b = withLine(write(b, mine, 'mine', 10), 11);
  const theirs = { id: 'theirs', made: 20, edited: 20, text: 'theirs' };
  const merged = mergeBooks(b, { v: 1, notes: [theirs], gone: {} });
  line = stepsWith(line, b, merged);
  b = merged;
  const r = stepBack(line, b, null)!;
  b = backTo(r.book, b, 30);
  assert.deepEqual(b.notes.filter((n) => !isBlank(n)).map((n) => n.text), ['theirs']);
  assert.equal(b.gone.theirs, undefined);
  b = backTo(stepBack(r.line, b, null, true)!.book, b, 31);
  assert.deepEqual(b.notes.filter((n) => !isBlank(n)).map((n) => n.text).sort(), ['mine', 'theirs']);
  assert.equal(stepsWith(line, b, b), line, 'nothing from elsewhere: the same steps');
});

test('the cursor goes to the end of what a step changed; the grey line says when', () => {
  assert.equal(endOfChange('The queen dies', 'The dies'), 4);
  assert.equal(endOfChange('The dies', 'The queen dies'), 10);
  assert.equal(endOfChange('', 'abc'), 3);
  assert.equal(endOfChange('abc', ''), 0);
  assert.equal(endOfChange('aa', 'a'), 1);
  assert.equal(writtenAt(at(22, 2, 25), at(22, 9)), 'Today 02:25');
  assert.equal(writtenAt(at(21, 21, 40), at(22, 0, 5)), 'Yesterday 21:40');
  assert.equal(writtenAt(at(12, 21, 40), at(22, 9)), '12 December 21:40');
  assert.equal(writtenAt(new Date(2025, 0, 3, 8, 5).getTime(), at(22, 9)), '3 January 2025 08:05');
});

test('places in space and on the picture of a shot are kept as they are; what makes no sense is left out', () => {
  const word = (id: string, at: unknown) => ({ id, at, text: 'x' }), arrow = (id: string, from: unknown) => ({ id, from, bend: [1, 1, 1], to: [2, 2, 2], raw: [] });
  const map = { space: 's', branch: 'main', layer: '', day: 3, ms: 0, as: 'true', lands: [], words: [word('a', [1, 2, 3]), word('b', [1, 2]), word('c', [1, 'x', 3]), word('d', [1])], arrows: [arrow('e', [0, 0, 0]), arrow('f', null)] };
  const camera = { lon: 1, lat: 2, zoom: 3, rotation: 10, tilt: 40, eye: 1, height: 2, target: [1, 2, 3] };
  const [n, m] = readBook({ notes: [{ id: 'n', made: 5, text: 'x', map, place: { space: 's', day: 3, ms: 0, branch: 'main', camera, as: 'true' } }, { id: 'm', made: 6, text: 'y', map: { ...map, as: 7, shot: { id: 'q', frame: 12 } }, place: { space: 's', day: 3, ms: 0, branch: 'main', shot: { id: 'q' } } }] }).notes;
  assert.deepEqual(n.map!.words.map((w) => w.at), [[1, 2, 3], [1, 2]]);
  assert.deepEqual(n.map!.arrows.map((a) => a.id), ['e']);
  assert.equal(n.map!.as, 'true');
  assert.deepEqual(n.place!.camera, camera);
  assert.equal(n.map!.shot, undefined);
  assert.deepEqual(m.map!.shot, { id: 'q', frame: 12 });
  assert.equal(m.map!.as, undefined);
});
