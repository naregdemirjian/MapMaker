// (D610) The desktop window's place between runs and the Mac's menus (continuity-18, continuity-20), without Electron.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readPlace, startRect, projectRect, menuTemplate, displayOf } from '../src/desktop/window-place.ts';

const main = { id: 1, workArea: { x: 0, y: 0, width: 1920, height: 1040 } };
const side = { id: 2, workArea: { x: 1920, y: 0, width: 2560, height: 1400 } };

test('the kept place is read safely: broken text or strange values are left out', () => {
  assert.deepEqual(readPlace(null), {});
  assert.deepEqual(readPlace('not json'), {});
  assert.deepEqual(readPlace('{"displayId":2,"bounds":{"x":10,"y":20,"width":0,"height":5},"maximized":"yes"}'), { displayId: 2 });
  assert.deepEqual(readPlace('{"bounds":{"x":10.4,"y":20,"width":800,"height":600},"maximized":false}'), { bounds: { x: 10, y: 20, width: 800, height: 600 }, maximized: false });
});

test('the small start window opens on the screen it was last on, else the main one', () => {
  assert.deepEqual(startRect({}, [main, side], main, [1180, 760]), { x: 370, y: 140, width: 1180, height: 760 });
  const r = startRect({ displayId: 2 }, [main, side], main, [1180, 760]);
  assert.deepEqual(r, { x: 1920 + 690, y: 320, width: 1180, height: 760 });
  // That screen unplugged: the main one.
  assert.equal(startRect({ displayId: 2 }, [main], main, [1180, 760]).x, 370);
  // Found by its bounds when the id changed (screens are numbered anew on some systems).
  assert.equal(displayOf({ displayId: 9, bounds: { x: 2000, y: 100, width: 1000, height: 800 } }, [main, side])?.id, 2);
  // Never larger than the screen.
  const small = { id: 3, workArea: { x: 0, y: 0, width: 1024, height: 700 } };
  assert.deepEqual(startRect({}, [small], small, [1180, 760]), { x: 0, y: 0, width: 1024, height: 700 });
});

test('a project opens the window at the size and place it had, or fills its screen as before', () => {
  assert.equal(projectRect({}, [main, side]), null, 'nothing kept: maximised as before');
  const kept = { displayId: 2, bounds: { x: 2100, y: 50, width: 1600, height: 1000 }, maximized: false };
  assert.deepEqual(projectRect(kept, [main, side]), { bounds: kept.bounds, maximized: false });
  assert.deepEqual(projectRect({ ...kept, maximized: true }, [main, side])?.maximized, true);
  // The screen it was on is gone: no kept place used.
  assert.equal(projectRect({ displayId: 2, bounds: kept.bounds }, [main]), null);
  // Hanging a little over the edge: moved inside.
  const r = projectRect({ displayId: 1, bounds: { x: 600, y: 100, width: 1600, height: 900 } }, [main, side]);
  assert.deepEqual(r?.bounds, { x: 320, y: 100, width: 1600, height: 900 });
});

test('the Mac has the app, Edit and Window menus; Windows and Linux none', () => {
  assert.equal(menuTemplate('win32'), null);
  assert.equal(menuTemplate('linux'), null);
  const mac = menuTemplate('darwin') ?? [];
  assert.deepEqual(mac.slice(0, 2).map((m) => m.role), ['appMenu', 'editMenu']);
  assert.ok(mac[2].submenu?.some((m) => m.role === 'minimize'));
});
