// The story line being viewed and changed (D379): which it is, its settings (as saved, or as a slider being dragged
// shows them), its look, and the changes made to it, each one undo step.
import { store } from './store.ts';
import { storySettings, saveStory, storiesOf, newItem, type StorySettings, type StoryItem } from '../domain/story.ts';
import { THEMES, mergeStyle, type StoryStyle } from './story-style.ts';
export { withForm } from './story-style.ts';
import type { World } from '../world-model/world.ts';
import { chosenOf } from './story-chosen.ts';
export { chosenOf };

/** The story line viewed: the one chosen, else the project's first (null: none yet). */
export function storyIdOf(world: World): string | null {
  const id = store.storyId;
  if (id && world.get('story', id)) return id;
  return storiesOf(world)[0]?.id ?? null;
}

/** Its settings: as a slider being dragged shows them, else as saved. */
export function storyNow(world: World): StorySettings {
  return store.storyDraft ?? storySettings(world, storyIdOf(world));
}

/** The look: its theme with its own changes over it. */
export function styleOf(s: StorySettings): StoryStyle {
  const theme = THEMES.find((t) => t.id === s.theme) ?? THEMES[0], st = mergeStyle(theme.style, s.style);
  // (D691) A timeline's shape is its rows, whatever shape its story line has.
  return s.kind === 'timeline' ? { ...st, layout: { ...st.layout, form: 'rows' } } : st;
}

/** A change saved (one undo step). With no story line yet, the first is made. */
export function changeStory(change: (s: StorySettings) => StorySettings, label: string): void {
  const world = store.world;
  if (!world) return;
  const id = storyIdOf(world);
  const made = store.execute((w) => saveStory(w, id, change, label));
  // (D691) The first change to a chart makes it a kept one: seen at the zoom it was seen at.
  if (made && made !== id) { if (store.storyFixed) store.storyScales[made] = store.story.scale ?? 1; else store.storySteps[made] = store.story.step; }
  store.set({ storyDraft: null, ...(made && made !== id ? { storyId: made } : {}) });
}

/** A change shown but not saved yet (while a slider or colour is being dragged). */
export function previewStory(change: (s: StorySettings) => StorySettings): void {
  const world = store.world;
  if (!world) return;
  store.set({ storyDraft: change(storySettings(world, storyIdOf(world))) });
}

/** One field of the look set (over the theme). */
export const setStyle = (sec: string, key: string, value: unknown) => (s: StorySettings): StorySettings => ({ ...s, style: { ...s.style, [sec]: { ...(s.style[sec] ?? {}), [key]: value } } });

/** A thing placed changed. */
export const setItem = (id: string, patch: Partial<StoryItem> | ((i: StoryItem) => StoryItem)) => (s: StorySettings): StorySettings => ({
  ...s, items: s.items.map((i) => (i.id === id ? (typeof patch === 'function' ? patch(i) : ({ ...i, ...patch } as StoryItem)) : i)),
});

/** The thing placed that is chosen (else null). */
export function chosenItem(world: World): StoryItem | null {
  const id = store.storyItem;
  if (!id || id.startsWith('line:')) return null;
  return storyNow(world).items.find((i) => i.id === id) ?? null;
}

/**
 * (storyline-16) The things placed that are chosen: several (Ctrl+click, a box) while the list holds the one chosen
 * last, else that one alone (choosing one thing anywhere ends a choice of several).
 */
export function chosenItems(): string[] {
  return chosenOf(store.storyItem, store.storyMany);
}

/** (storyline-16) A thing placed added to those chosen, or taken out of them (Ctrl+click). */
export function toggleChosen(id: string): void {
  const now = chosenItems();
  const next = now.includes(id) ? now.filter((x) => x !== id) : [...now, id];
  store.set({ storyMany: next, storyItem: next[next.length - 1] ?? null, ...(next.length ? { selection: null, multi: null } : {}) });
}

/** (storyline-16) Several things placed locked in place, or all unlocked when all are locked (lines have no lock). */
export function lockItems(items: StoryItem[]): void {
  const lockable = items.filter((i) => i.kind !== 'link');
  if (!lockable.length) return;
  const lock = lockable.some((i) => !('locked' in i && i.locked));
  const ids = new Set(lockable.map((i) => i.id));
  changeStory((s) => ({ ...s, items: s.items.map((i) => (ids.has(i.id) && i.kind !== 'link' ? ({ ...i, locked: lock } as StoryItem) : i)) }), lock ? (ids.size > 1 ? `Lock ${ids.size} things in place` : 'Lock in place') : (ids.size > 1 ? `Unlock ${ids.size} things` : 'Unlock'));
}

/** Things placed taken away, with the lines drawn to them. */
export function removeItems(ids: string[]): void {
  const gone = new Set(ids);
  changeStory((s) => ({ ...s, items: s.items.filter((i) => !gone.has(i.id) && !(i.kind === 'link' && ((('item' in i.from) && gone.has(i.from.item)) || (('item' in i.to) && gone.has(i.to.item))))) }), ids.length > 1 ? `Remove ${ids.length} things from the chart` : 'Remove from the chart');
  store.set({ storyItem: null, storyMany: [] });
}

/** (D522, storyline-28) What the item menu and the Edit menu both do to a placed thing. */
export function orderItem(it: StoryItem, front: boolean): void {
  changeStory((x) => ({ ...x, items: front ? [...x.items.filter((i) => i.id !== it.id), it] : [it, ...x.items.filter((i) => i.id !== it.id)] }), front ? 'Bring to the front' : 'Send to the back');
}
export function duplicateItem(it: StoryItem): void {
  if (it.kind === 'link') return;
  const copy = { ...it, id: newItem(it.kind, { t: 0, y: 0 }).id, y: it.y + 24, ...(it.pin ? { pin: { ...it.pin, dy: it.pin.dy + 24 } } : {}) } as StoryItem;
  changeStory((x) => ({ ...x, items: [...x.items, copy] }), 'Duplicate');
  store.set({ storyItem: copy.id, selection: null, multi: null });
}
export function lockItem(it: StoryItem): void {
  if (it.kind === 'link') return;
  const locked = !!it.locked;
  changeStory(setItem(it.id, { locked: !locked } as Partial<StoryItem>), locked ? 'Unlock' : 'Lock in place');
}
