// The rules of the app's one routing of keys (D497): which keys a control keeps for itself, what every window answers,
// when Enter presses a window's main button, a window's own Undo, and the keys' names on a Mac.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ownKey, windowKeyOf, enterPressesMain, windowUndo, keyWords, type KeyLike } from '../src/ui/keys.ts';

const key = (k: string, o: Partial<KeyLike> = {}): KeyLike => ({ key: k, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...o });

test('a control keeps only the keys it uses itself; the rest are the map\'s (D497)', () => {
  // A text box: every key, its own undo too.
  for (const k of ['b', ' ', 'Delete', 'Backspace', 'ArrowLeft', 'Enter']) assert.equal(ownKey('text', key(k)), true, k);
  assert.equal(ownKey('text', key('z', { ctrlKey: true })), true);
  // Nothing in hand: nothing.
  assert.equal(ownKey('none', key('b')), false);
  // A slider: its arrows, not the tool letters, Space or Delete.
  assert.equal(ownKey('slider', key('ArrowRight')), true);
  assert.equal(ownKey('slider', key('Home')), true);
  for (const k of ['b', ' ', 'Delete']) assert.equal(ownKey('slider', key(k)), false, k);
  // A tick box: Space alone. A choice of several: Space and the arrows.
  assert.equal(ownKey('tick', key(' ')), true);
  assert.equal(ownKey('tick', key('ArrowRight')), false);
  assert.equal(ownKey('radio', key('ArrowDown')), true);
  // A button reached with Tab: Space and Enter.
  assert.equal(ownKey('button', key(' ')), true);
  assert.equal(ownKey('button', key('Enter')), true);
  assert.equal(ownKey('button', key('Delete')), false);
  // A list: every plain key (letters jump in it), no command.
  assert.equal(ownKey('list', key('b')), true);
  assert.equal(ownKey('list', key('e', { ctrlKey: true })), false);
  assert.equal(ownKey('slider', key('ArrowRight', { altKey: true })), false);
});

test('what every window answers: Escape always; Undo and Redo unless a text box has the keyboard (D490, D497)', () => {
  assert.equal(windowKeyOf(key('Escape'), true), 'escape');
  assert.equal(windowKeyOf(key('z', { ctrlKey: true }), false), 'undo');
  assert.equal(windowKeyOf(key('Z', { metaKey: true, shiftKey: true }), false), 'redo');
  assert.equal(windowKeyOf(key('y', { ctrlKey: true }), false), 'redo');
  assert.equal(windowKeyOf(key('z', { ctrlKey: true }), true), null, 'the text box\'s own undo');
  assert.equal(windowKeyOf(key('z', { ctrlKey: true, altKey: true }), false), null);
  assert.equal(windowKeyOf(key('z'), false), null);
});

test('Enter presses a window\'s main button, but not from a list, a button in hand or a box of several lines (D497)', () => {
  assert.equal(enterPressesMain('text', key('Enter'), false), true);
  assert.equal(enterPressesMain('none', key('Enter'), false), true);
  assert.equal(enterPressesMain('tick', key('Enter'), false), true);
  assert.equal(enterPressesMain('list', key('Enter'), false), false);
  assert.equal(enterPressesMain('button', key('Enter'), false), false, 'Enter presses the button in hand, not the main one too');
  assert.equal(enterPressesMain('text', key('Enter'), true), false, 'a new line');
  assert.equal(enterPressesMain('text', key('Enter', { ctrlKey: true }), true), true);
  assert.equal(enterPressesMain('text', { ...key('Enter'), repeat: true }, false), false, 'Enter held down presses once');
  assert.equal(enterPressesMain('text', key('Enter', { shiftKey: true }), false), false);
  assert.equal(enterPressesMain('text', key('a'), false), false);
});

test('a window\'s Undo takes back only what was done since it opened, and Redo only what was taken back there (D497)', () => {
  const since = { mark: 10, undone: 0 };
  assert.equal(windowUndo('undo', since, 10), false, 'nothing done in the window: the map behind is left alone');
  assert.equal(windowUndo('redo', since, 10), false);
  assert.equal(windowUndo('undo', since, 12), true);
  assert.equal(windowUndo('undo', since, 11), true);
  assert.equal(windowUndo('undo', since, 10), false);
  assert.equal(windowUndo('redo', since, 10), true);
  assert.equal(windowUndo('redo', since, 11), true);
  assert.equal(windowUndo('redo', since, 12), false);
});

test('the keys\' names: as written on a PC; the Mac\'s signs on a Mac (D497)', () => {
  assert.equal(keyWords('Ctrl+Shift+Z', false), 'Ctrl+Shift+Z');
  assert.equal(keyWords('Ctrl+Z', true), '⌘Z');
  assert.equal(keyWords('Ctrl+Shift+E', true), '⌘Shift+E');
  assert.equal(keyWords('Alt+1', true), '⌥1');
});
