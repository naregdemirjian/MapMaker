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
