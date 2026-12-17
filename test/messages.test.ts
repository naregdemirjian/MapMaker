// The app's messages (D499): as long as it takes to read, failures in plain words with the computer's own as details,
// one message for the same said again, quick undos one note, a failure never pushed out, the last twenty kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readingMs, plainFailure, quotedOnce, groupText, addMessage, visibleMessages, keepInLog, KEPT, type Message } from '../src/ui/messages.ts';

let seq = 0;
const msg = (text: string, kind: Message['kind'] = 'info', o: Partial<Message> = {}): Message => ({ id: ++seq, text, kind, count: 1, at: seq * 1000, stay: kind === 'error', ms: readingMs(text), ...o });

test('a message stays as long as it takes to read: 2 seconds and 1 for every 3 words', () => {
  assert.equal(readingMs('Version saved.'), 2667);
  assert.equal(readingMs('one two three four five six seven eight nine'), 5000);
  assert.ok(readingMs('Undid: Rename', true) >= 8000, 'with a button, time to reach it');
  assert.ok(readingMs('word '.repeat(400)) <= 30000, 'never more than half a minute');
});

test('a failure is said in plain words, the computer’s own words kept as details', () => {
  const p = plainFailure('The version could not be saved: Failed to fetch');
  assert.equal(p.text, 'The version could not be saved: Map Maker’s service did not answer: it may have stopped.');
  assert.equal(p.details, 'Failed to fetch');
  assert.equal(plainFailure('Failed to fetch').text, 'Map Maker’s service did not answer: it may have stopped.');
  assert.equal(plainFailure('Cannot reach the Map Maker service: Failed to fetch').text, 'Cannot reach the Map Maker service.', 'the service named once');
  assert.match(plainFailure('Could not write: ENOSPC: no space left on device, write').text, /the disk is full/);
  assert.deepEqual(plainFailure('That file is not a pack.'), { text: 'That file is not a pack.' }, 'plain words stay as they are');
});

test('a name is quoted once', () => {
  assert.equal(quotedOnce('Create event "The great flood"'), 'Create event "The great flood"');
  assert.equal(quotedOnce('Rename Golden Horde'), '“Rename Golden Horde”');
});

test('the same said again at once is one message with a count', () => {
  const a = msg('The Earth basemap could not be loaded.', 'error');
  const r = addMessage([a], msg('The Earth basemap could not be loaded.', 'error'));
  assert.equal(r.shown.length, 1);
  assert.equal(r.now.count, 2);
  assert.equal(r.now.id, a.id, 'the same line in the list');
  assert.equal(addMessage([a], msg('Other.', 'error')).shown.length, 2);
});

test('quick undos are one note that names them', () => {
  const lead = (parts: string[]) => groupText('Undid', parts);
  let shown: Message[] = [];
  for (const part of ['Lock “France”', 'Rename to “Gaul”', 'Move the border', 'Colour of “Gaul”']) {
    shown = addMessage(shown, msg(`Undid: ${part}`, 'info', { group: 'undo', parts: [part] }), lead).shown;
  }
  assert.equal(shown.length, 1);
  assert.equal(shown[0].text, 'Undid 4 steps: Colour of “Gaul”, Move the border, Rename to “Gaul”, …');
  assert.equal(groupText('Undid', ['Lock “France”']), 'Undid: Lock “France”');
});

test('a failure is never pushed out of sight by newer notes', () => {
  const fail = msg('The backup could not be written.', 'error');
  const all = [fail, ...['a', 'b', 'c', 'd', 'e', 'f'].map((t) => msg(t))];
  const v = visibleMessages(all);
  assert.equal(v.shown.length, 4);
  assert.ok(v.shown.includes(fail), 'the failure stays shown');
  assert.deepEqual(v.shown.slice(1).map((m) => m.text), ['d', 'e', 'f'], 'with the newest notes');
  assert.equal(v.more, 3, '"+3 more"');
  assert.equal(visibleMessages(all.slice(0, 3)).more, 0);
});

test('the list keeps the last twenty, the newest first', () => {
  let log: Message[] = [];
  const first = msg('first');
  log = keepInLog(log, first);
  for (let i = 0; i < 25; i++) log = keepInLog(log, msg(`m${i}`));
  assert.equal(log.length, KEPT);
  assert.equal(log[0].text, 'm24');
  assert.ok(!log.includes(first));
  const again = { ...log[5], count: 2 };
  log = keepInLog(log, again);
  assert.equal(log[0], again, 'said again: moved to the top, not listed twice');
  assert.equal(log.length, KEPT);
});
