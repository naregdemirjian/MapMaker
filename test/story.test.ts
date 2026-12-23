// Story lines kept with the project (D379): their settings, looks and placed things; every change one undo step.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/world-model/world.ts';
import { invertDiffs } from '../src/world-model/schema.ts';
import * as cmd from '../src/domain/commands.ts';
import { storySettings, saveStory, createStory, renameStory, deleteStory, storiesOf, newItem, linksTo, DEFAULT_STORY } from '../src/domain/story.ts';

function project() {
  const world = new World();
  cmd.seedProject(world, 'Stories');
  return world;
}
const undo = (world: World, r: cmd.CommandResult) => world.applyDiffs(invertDiffs(r.diffs));

test('story lines: the first change makes one; settings, looks and things placed are kept; each step undoes', () => {
  const world = project();
  assert.deepEqual(storySettings(world, null), DEFAULT_STORY);
  const first = saveStory(world, null, (s) => ({ ...s, theme: 'parchment', style: { lines: { curve: 0.8 } } }), 'Story line: Parchment');
  const id = first.result;
  assert.equal(storiesOf(world).length, 1);
  assert.equal(world.get('story', id)!.name, 'Story line');
  assert.equal(storySettings(world, id).theme, 'parchment');
  const pic = newItem('picture', { t: 1066, y: 40 }, { file: 'map.png', reference: true });
  const note = newItem('note', { t: 1070, y: 90 }, { title: 'Harold', text: 'Crowned in January.' });
  const link = newItem('link', { t: 0, y: 0 }, { from: { item: note.id }, to: { event: 'ev1' } });
  const placed = saveStory(world, id, (s) => ({ ...s, items: [...s.items, pic, note, link], looks: { ev1: { color: '#ff0000', card: 'on' } } }), 'Add a picture');
  const got = storySettings(world, id);
  assert.equal(got.items.length, 3);
  assert.equal(got.looks.ev1.color, '#ff0000');
  assert.deepEqual(linksTo(got.items, note.id).map((l) => l.id), [link.id]);
  undo(world, placed);
  assert.equal(storySettings(world, id).items.length, 0);
  undo(world, first);
  assert.equal(storiesOf(world).length, 0);
});

test('story lines: new, a copy, renamed, deleted; bad settings read as the first ones', () => {
  const world = project();
  const a = createStory(world, 'Kings').result;
  saveStory(world, a, (s) => ({ ...s, lines: 'groups', ruler: 'time' }), 'x');
  const b = createStory(world, 'Kings, for print', a).result;
  assert.equal(storySettings(world, b).lines, 'groups');
  assert.deepEqual(storiesOf(world).map((s) => s.name), ['Kings', 'Kings, for print']);
  renameStory(world, b, 'Poster');
  assert.equal(world.get('story', b)!.name, 'Poster');
  assert.throws(() => createStory(world, '  '));
  const d = deleteStory(world, a);
  assert.deepEqual(storiesOf(world).map((s) => s.name), ['Poster']);
  undo(world, d);
  assert.equal(storiesOf(world).length, 2);
  world.applyDiffs([{ table: 'story', before: world.get('story', b)!, after: { ...world.get('story', b)!, settings: '{"lines":5,"items":[1,{"id":"x","kind":"note"}],"style":"no"}' } }]);
  const s = storySettings(world, b);
  assert.equal(s.lines, 'one'); assert.deepEqual(s.style, {}); assert.equal(s.items.length, 1);
});

test('story lines (D623): sections kept; from an event, its dates; with no end, until the next; eras added once', async () => {
  const { sectionSpans, sectionsFromEras } = await import('../src/domain/story.ts');
  const world = project();
  const id = saveStory(world, null, (s) => ({ ...s, ruler: 'squeezed', sections: [{ id: 'a', name: 'First Age', start: 0 }, { id: 'w', name: '', event: 'war' }, { id: 'gone', name: 'X', event: 'nope' }] }), 'x').result;
  const got = storySettings(world, id);
  assert.equal(got.ruler, 'squeezed');
  assert.equal(got.sections.length, 3);
  const spans = sectionSpans(got.sections, (e) => (e === 'war' ? { t0: 1990, t1: 1995, name: 'The War' } : null), (d) => 1970 + d / 365.25);
  assert.deepEqual(spans.map((s) => [s.id, s.name, s.t0, s.t1]), [['a', 'First Age', 1970, 1990], ['w', 'The War', 1990, 1995]]);
  // Kept before: no sections; malformed ones left out.
  world.applyDiffs([{ table: 'story', before: world.get('story', id)!, after: { ...world.get('story', id)!, settings: '{"sections":[{"id":"x"},{"id":"y","name":3,"start":5,"end":"z"},5],"ruler":"odd"}' } }]);
  const s = storySettings(world, id);
  assert.deepEqual(s.sections, [{ id: 'y', name: '', start: 5 }]);
  assert.equal(s.ruler, 'even');
  const eras = [{ name: 'Second Age', startDay: 100 }, { name: 'Third Age', startDay: 200 }];
  const made = sectionsFromEras([], eras);
  assert.deepEqual(made.map((m) => [m.name, m.start]), [['Second Age', 100], ['Third Age', 200]]);
  assert.equal(sectionsFromEras(made, eras).length, 0, 'not twice');
});

test('a row of periods as sections (D691): one entry kept, a section for each period with its name, dates and colour; the row gone, none', async () => {
  const { sectionSpans } = await import('../src/domain/story.ts');
  const { RECIPES } = await import('../src/domain/story-recipes.ts');
  const world = project();
  const id = saveStory(world, null, (s) => ({ ...s, sections: [{ id: 'r', name: '', row: '' }, { id: 'k', name: '', row: 'khans' }, { id: 'a', name: 'After', start: 25568 }] }), 'x').result;
  const got = storySettings(world, id);
  assert.deepEqual(got.sections, [{ id: 'r', name: '', row: '' }, { id: 'k', name: '', row: 'khans' }, { id: 'a', name: 'After', start: 25568 }], 'the first row\'s id is empty: kept all the same');
  const rows: Record<string, Array<{ id: string; name: string; t0: number; t1: number; color: string }>> = { '': [{ id: 'p1', name: 'World war 3', t0: 2030, t1: 2040, color: '#e5484d' }, { id: 'p2', name: 'A day', t0: 2035, t1: 2035, color: '#4f8fd9' }] };
  const spans = sectionSpans(got.sections, () => null, (d) => 1970 + d / 365.25, (r) => rows[r] ?? []);
  assert.deepEqual(spans.map((s) => [s.id, s.name, Math.round(s.t0), s.t1 && Math.round(s.t1), s.color, s.period, s.of]), [
    ['r:p1', 'World war 3', 2030, 2040, '#e5484d', 'p1', 'r'], ['r:p2', 'A day', 2035, 2040, '#4f8fd9', 'p2', 'r'], ['a', 'After', 2040, null, undefined, undefined, undefined]]);
  assert.deepEqual(sectionSpans(got.sections, () => null, (d) => d).map((s) => s.id), ['a'], 'read without periods: only its own');
  // The chart of ages takes them from the periods where there are some, else from the calendar's eras.
  const ages = RECIPES.find((r) => r.id === 'ages')!, eras = [{ name: 'First Age', startDay: 0 }];
  assert.deepEqual(ages.make!({ eras, periods: '' }).sections.map((s) => [s.row, s.start]), [['', undefined]]);
  assert.deepEqual(ages.make!({ eras }).sections.map((s) => [s.row, s.start]), [[undefined, 0]]);
  assert.equal(ages.after!({ eras: [], periods: 'khans' }), null);
});
