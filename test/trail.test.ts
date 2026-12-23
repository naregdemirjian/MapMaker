// (D678) The way back through what was opened, as in a web browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Trail, type Step } from '../src/ui/trail.ts';

const at = (page: string, id: string | null, more: Partial<Step> = {}): Step => ({ page: page as Step['page'], space: 'earth', branch: 'main', shot: null, selection: id ? { kind: 'entity', id } : null, multi: null, time: { day: 0, ms: 0 }, camera: null, ...more });
const all = (_: Step) => true;
/** A trail with a clock: each act a second after the last. */
function walk() {
  const t = new Trail(); let ms = 0, now = at('history', null);
  return {
    t, now: () => now,
    open(s: Step, linked = false) { ms += 1000; t.linking = linked; t.see((now = s), ms); },
    part(s: Step) { ms += 5; t.see((now = s), ms); },
    go(by: -1 | 1, stands = all) { const to = t.go(by, now, stands); if (to) { now = { ...to }; t.stand(now); } return to; },
  };
}
const id = (s: Step | null) => (s ? `${s.page}:${s.selection?.kind === 'entity' ? s.selection.id : '-'}` : null);

test('back and forward through what was opened', () => {
  const w = walk();
  for (const x of ['a', 'b', 'c']) w.open(at('history', x));
  assert.equal(id(w.go(-1)), 'history:b'); assert.equal(id(w.go(-1)), 'history:a'); assert.equal(id(w.go(-1)), null, 'no further than the first');
  assert.equal(id(w.go(1)), 'history:b'); assert.equal(id(w.go(1)), 'history:c'); assert.equal(id(w.go(1)), null);
  // Something else opened from the middle: what came after is gone.
  w.go(-1); w.open(at('history', 'd'));
  assert.equal(id(w.go(1)), null); assert.equal(id(w.go(-1)), 'history:b');
});

test('a step keeps the date and the view as they were left there', () => {
  const w = walk(), day = (n: number) => ({ time: { day: n, ms: 0 } });
  w.open(at('history', 'a', day(1))); w.open(at('history', 'a', day(50))); // the date moved with the same thing chosen: no step
  w.open(at('history', 'b', day(90)));
  const back = w.go(-1)!;
  assert.equal(id(back), 'history:a'); assert.equal(back.time.day, 50); assert.equal(w.go(-1), null);
});

test('what was let go is opened again; a room with nothing chosen is no step once something is', () => {
  const w = walk();
  w.open(at('history', 'a')); w.open(at('history', null));
  assert.equal(id(w.go(-1)), 'history:a');
  w.open(at('timeline', null)); w.open(at('timeline', 'b'));
  assert.equal(id(w.go(-1)), 'history:a');
  assert.equal(id(w.go(1)), 'timeline:b');
  // A room opened and nothing chosen there yet: back to where one came from.
  w.open(at('looks', null));
  assert.equal(id(w.go(-1)), 'timeline:b');
});

test('one act that says itself in parts is one step', () => {
  const w = walk();
  w.open(at('history', 'a'));
  w.open(at('history', null, { space: 'town' })); w.part(at('history', 'b', { space: 'town' }));
  assert.equal(id(w.go(-1)), 'history:a');
  // One that ends where it began is none.
  w.open(at('looks', 'a')); w.part(at('history', 'a'));
  assert.equal(w.go(-1), null);
});

test('what is no longer there is stepped over; the page a link came from is named', () => {
  const w = walk();
  w.open(at('history', 'a')); w.open(at('history', 'gone'), true); w.open(at('history', 'c'), true);
  assert.equal(id(w.t.from(w.now())), 'history:gone');
  assert.equal(id(w.go(-1, (s) => s.selection?.kind === 'entity' && s.selection.id !== 'gone')), 'history:a');
  assert.equal(w.t.from(w.now()), null, 'opened by hand');
  w.open(at('history', 'b'), true); w.open(at('history', 'd'));
  assert.equal(w.t.from(w.now()), null);
  w.go(-1); assert.equal(id(w.t.from(w.now())), 'history:a', 'still, after coming back to it');
  // Gone through at once, back to a room.
  assert.equal(id(w.t.goTo((s) => s.page === 'history')), 'history:a');
  assert.deepEqual(w.t.recent().map(id).sort(), ['history:a', 'history:b', 'history:d']);
  w.t.clear(); assert.equal(w.go(-1), null); assert.deepEqual(w.t.recent(), []);
});

test('no more steps are kept than are of use', () => {
  const w = walk();
  for (let i = 0; i < 200; i++) w.open(at('history', `x${i}`));
  let n = 0; while (w.go(-1)) n++;
  assert.equal(n, 79); assert.equal(id(w.now()), 'history:x120');
});

test("the project's home is a step; what was opened is kept with the project's view, and read again only where it is sound (D683)", () => {
  const w = walk();
  w.open(at('history', 'a')); w.open(at('history', 'a', { home: 'project' })); w.open(at('history', 'a', { home: 'read', reading: 'c1' })); w.open(at('history', 'a', { home: 'read', reading: 'c2' }));
  assert.equal(w.go(-1)?.reading, 'c1'); assert.equal(w.t.goTo((s) => s.home !== 'read')?.home, 'project');
  w.t.stand(at('history', 'a', { home: 'project' })); w.open(at('timeline', 'b', { time: { day: 7, ms: 5 } })); w.open(at('timeline', 'c'));
  const kept = JSON.parse(JSON.stringify(w.t.keep())), again = new Trail();
  again.load(kept);
  assert.deepEqual(again.recent().map(id), ['timeline:c', 'timeline:b', 'history:a']);
  assert.deepEqual(again.go(-1, at('timeline', 'c'), all)?.time, { day: 7, ms: 5 });
  again.load([...kept, null, 5, { ...kept[0], page: 'nowhere' }, { ...kept[0], camera: { lon: 'x' } }]);
  assert.equal(again.recent().length, 3);
  again.load('damaged'); assert.deepEqual(again.recent(), []);
});

test('(D690) several chosen together are one step, and not that of the last one clicked', () => {
  const w = walk(), many = (...ids: string[]): Partial<Step> => ({ multi: { kind: 'entity', ids } });
  w.open(at('history', 'a'));
  w.open(at('history', 'b', many('a', 'b'))); w.open(at('history', 'c', many('a', 'b', 'c')));
  // One of them opened by a link on their page: the way back to all of them.
  w.open(at('history', 'c'), true);
  assert.deepEqual(w.t.from(w.now())?.multi?.ids, ['a', 'b', 'c']);
  const back = w.go(-1)!;
  assert.deepEqual([id(back), back.multi?.ids], ['history:c', ['a', 'b', 'c']]);
  assert.equal(id(w.go(-1)), 'history:a', 'one step, however many were added');
  // Each opened alone is among those opened of late; the last clicked of several is not for that.
  assert.deepEqual(w.t.recent().map(id), ['history:c', 'history:a']);
});
