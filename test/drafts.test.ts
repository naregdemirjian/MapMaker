// Work kept on closing, the app's one way (D496, from the Galaxy Studio's D490): a draft for each thing of each
// project, read again after a restart, dropped when used; a form keeps only the boxes that were changed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readDraft, writeDraft, dropDraft, draftsUse, targetOf, sameWork, fieldOf, withField, keptKind, keptKindOf, carryKept, type Draft } from '../src/ui/drafts.ts';

/** This computer's store, as a test has it: `room` characters at most (0: no limit). */
function fakeStore(room = 0) {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => { if (room && v.length > room) throw new Error('QuotaExceededError'); items.set(k, v); },
    removeItem: (k: string) => { items.delete(k); },
  };
}

test('a draft is kept for one thing of one project, read again after a restart, and gone once dropped', () => {
  const st = fakeStore();
  let project: string | null = 'p1';
  const gone: string[] = [];
  draftsUse({ project: () => project, storage: () => st, dropped: (k, t) => gone.push(`${k}:${t}`) });
  assert.equal(readDraft('new-event', 'm1'), null);
  writeDraft('new-event', 'm1', { v: 1, work: { name: 'The fall of Aurin' }, savedAt: 5 });
  assert.deepEqual(readDraft('new-event', 'm1')?.work, { name: 'The fall of Aurin' });
  assert.equal(readDraft('new-event', 'm2'), null, 'another map has its own');
  assert.equal(readDraft('calendar', 'm1'), null, 'another window has its own');
  assert.deepEqual([...st.items.keys()], ['mapmaker.draft.p1.new-event.m1']);
  // Another project: its own drafts.
  project = 'p2';
  assert.equal(readDraft('new-event', 'm1'), null);
  project = 'p1';
  // After a restart (nothing in memory): read from this computer's store.
  draftsUse({});
  assert.deepEqual(readDraft('new-event', 'm1')?.work, { name: 'The fall of Aurin' });
  dropDraft('new-event', 'm1');
  assert.equal(readDraft('new-event', 'm1'), null);
  assert.equal(st.items.size, 0);
  assert.deepEqual(gone, ['new-event:m1'], 'its note is told to go');
  dropDraft('new-event', 'm1');
  assert.deepEqual(gone, ['new-event:m1'], 'nothing to tell when there was none');
  // No project open: nothing is kept.
  project = null;
  writeDraft('new-event', 'm1', { v: 1, work: { name: 'x' }, savedAt: 1 });
  assert.equal(st.items.size, 0);
  assert.equal(targetOf(null), 'new');
  assert.equal(targetOf('m7'), 'm7');
});

test('work for this visit only stays out of the store; work too big is cut by its kind, else kept for the visit', () => {
  const st = fakeStore(60);
  draftsUse({ project: () => 'p', storage: () => st, dropped: () => undefined });
  writeDraft('import-borders', 'm', { v: 1, work: { files: ['a'] }, savedAt: 1 }, { memory: true });
  assert.equal(st.items.size, 0);
  assert.deepEqual(readDraft('import-borders', 'm')?.work, { files: ['a'] });
  // Too big, with a way to cut it: the cut one is written; all of it stays for the visit.
  const big = { v: 1 as const, work: { a: 1 }, savedAt: 1, undo: 'x'.repeat(100) };
  writeDraft('galaxy', 'm', big, { slim: (d) => ({ ...d, undo: '' }) });
  assert.equal(JSON.parse(st.items.get('mapmaker.draft.p.galaxy.m')!).undo, '');
  assert.equal(readDraft<typeof big>('galaxy', 'm')?.undo.length, 100);
  // Too big, no way to cut it: for this visit.
  writeDraft('calendar', 'm', { v: 1, work: { name: 'y'.repeat(100) }, savedAt: 1 });
  assert.equal(st.items.has('mapmaker.draft.p.calendar.m'), false);
  assert.ok(readDraft('calendar', 'm'));
  // A damaged record is no draft.
  const st2 = fakeStore();
  st2.items.set('mapmaker.draft.p.calendar.m', '{not json');
  st2.items.set('mapmaker.draft.p.statistics.m', '{"v":2,"work":{}}');
  draftsUse({ storage: () => st2 });
  assert.equal(readDraft('calendar', 'm'), null);
  assert.equal(readDraft('statistics', 'm'), null);
});

test("the studios' drafts kept before (D490) are still read, and moved to the app's own name on the next change", () => {
  const st = fakeStore();
  draftsUse({ project: () => 'p', storage: () => st, dropped: () => undefined });
  const old: Draft<{ arms: number }> & { name: string } = { v: 1, work: { arms: 3 }, savedAt: 1, name: 'Aurin' };
  st.items.set('mapmaker.studio.p.galaxy.new', JSON.stringify(old));
  assert.deepEqual(readDraft('galaxy', 'new')?.work, { arms: 3 });
  writeDraft('galaxy', 'new', { ...old, work: { arms: 4 } });
  assert.deepEqual([...st.items.keys()], ['mapmaker.draft.p.galaxy.new']);
  st.items.set('mapmaker.studio.p.planet.m1', JSON.stringify(old));
  draftsUse({});
  assert.ok(readDraft('planet', 'm1'));
  dropDraft('planet', 'm1');
  assert.deepEqual([...st.items.keys()], ['mapmaker.draft.p.galaxy.new']);
  // (Only the studios had drafts before: no other window reads the old name.)
  st.items.set('mapmaker.studio.p.calendar.m1', JSON.stringify(old));
  assert.equal(readDraft('calendar', 'm1'), null);
});

test('a form keeps only the boxes changed: the others follow what the window starts with when it is opened again', () => {
  let work = {};
  work = withField(work, 'name', 'Fall of the March', '');
  work = withField(work, 'groups', ['g1'], [] as string[]);
  assert.deepEqual(work, { name: 'Fall of the March', groups: ['g1'] });
  assert.equal(fieldOf(work, 'name', ''), 'Fall of the March');
  assert.equal(fieldOf(work, 'type', 'general'), 'general', 'a box left alone has no kept value');
  // Set back to what the window starts with: no longer kept; nothing kept, nothing to say.
  work = withField(work, 'name', '', '');
  work = withField(work, 'groups', [], [] as string[]);
  assert.deepEqual(work, {});
  // A kept value that is null or false is still a kept value.
  work = withField(work, 'end', null, [1, 0] as [number, number] | null);
  work = withField(work, 'record', false, true);
  assert.equal(fieldOf(work, 'end', [1, 0] as [number, number] | null), null);
  assert.equal(fieldOf(work, 'record', true), false);
  assert.ok(sameWork({ a: [1, 2] }, { a: [1, 2] }) && !sameWork([1], [1, 2]) && !sameWork([], {}) && !sameWork('1', 1));
});

test('a kind of kept work says what its note offers', () => {
  keptKind('test-kind', { text: (t) => `kept for ${t}`, back: { label: 'Back to it', run: () => undefined }, drop: 'Throw it away', brief: true });
  const k = keptKindOf('test-kind')!;
  assert.equal(k.text('m1', { v: 1, work: {}, savedAt: 0 }), 'kept for m1');
  assert.equal(k.drop, 'Throw it away');
  assert.equal(keptKindOf('no-such-kind'), null);
});

test('what is kept under a project follows it when it is renamed, and the view when it is copied', () => {
  const items = new Map<string, string>([
    ['mapmaker.view.old', '{"spaceId":"m1"}'],
    ['mapmaker.draft.old.new-event.m1', '{"v":1}'],
    ['mapmaker.studio.old.galaxy.m2', '{"v":1}'],
    ['mapmaker.draft.older.new-event.m1', 'another project'],
    ['mapmaker.lastProject', 'old'],
  ]);
  const st = { get length() { return items.size; }, key: (i: number) => [...items.keys()][i] ?? null, getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => { items.set(k, v); }, removeItem: (k: string) => { items.delete(k); }, clear: () => items.clear() } as Storage;
  carryKept('old', 'copy', 'copied', st);
  assert.equal(items.get('mapmaker.view.copy'), '{"spaceId":"m1"}', 'a copy opens where the first was left');
  assert.equal(items.has('mapmaker.draft.copy.new-event.m1'), false, 'unfinished work stays with the first');
  assert.equal(items.get('mapmaker.view.old'), '{"spaceId":"m1"}');
  carryKept('old', 'new', 'moved', st);
  assert.deepEqual([...items.keys()].sort(), ['mapmaker.draft.new.new-event.m1', 'mapmaker.draft.older.new-event.m1', 'mapmaker.lastProject', 'mapmaker.studio.new.galaxy.m2', 'mapmaker.view.copy', 'mapmaker.view.new']);
  assert.equal(items.get('mapmaker.lastProject'), 'new');
});
