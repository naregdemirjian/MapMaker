// What is done to a chapter from more than one place (its menu, the crumb, the Story list): asked, done as one step,
// said (D673).
import { store, type MenuItem } from './store.ts';
import * as cmd from '../domain/commands.ts';
import { chapterNode, chapterPath, chapterTree, homeChapter, isTheme, UNSORTED } from '../domain/chapters.ts';
import { chapterName, chapterNow, enterChapter, fitChapter, leaveDeleted } from './chapter.ts';
import { statusItem } from './status.tsx';

/** A new chapter, its name asked: inside the one given, else inside the one entered (undefined: that; '': on top). */
export async function newChapterAsked(parent?: string, theme = false): Promise<string | null> {
  const w = store.world!, now = chapterNow(), here = now && now !== UNSORTED && !isTheme(w.get('event_group', now)) ? now : '';
  const into = theme ? '' : parent ?? here, in_ = into ? w.get('event_group', into)?.name : null;
  const name = await store.askText(theme ? 'New theme' : 'New chapter', theme ? 'Its name (travellers, trade: events of any chapter can be under it)' : in_ ? `Its name (inside “${in_}”)` : 'Its name (a war, a reign, a century)', '', theme ? 'Create theme' : 'Create chapter');
  if (!name?.trim()) return null;
  const id = store.execute((wd) => cmd.createEventGroup(wd, name.trim(), undefined, { parent: into, theme }));
  // (D674) Chosen, as any new thing: its page is in Properties, and the Story list opens the way to it.
  // (D683: made on the project's home, its card comes there.)
  if (id) store.set({ ...(store.eventFilter ? { eventFilter: [...store.eventFilter, id] } : {}), ...(store.home ? {} : { selection: { kind: 'chapter' as const, id }, multi: null, designAll: null }) });
  return id ?? null;
}

/** (D521, timeline-68) A new chapter made straight from some events; inside the one they are all in (D673: a campaign out of a reign stays part of it). */
export async function chapterFromEvents(ids: readonly string[]): Promise<void> {
  const w = store.world!, homes = new Set(ids.map((id) => homeChapter(w, id))), parent = homes.size === 1 ? [...homes][0] ?? '' : '';
  const name = await store.askText('New chapter', parent ? `Its name (it goes inside “${w.get('event_group', parent)?.name}”, where they are now)` : 'Its name (a war, a dynasty, a region)', '', 'Create chapter');
  if (!name?.trim()) return;
  store.beginGesture();
  const id = store.execute((wd) => cmd.createEventGroup(wd, name.trim(), undefined, { parent }));
  if (id) store.execute((wd) => cmd.moveToChapter(wd, [...ids], id));
  store.endGesture(false, `New chapter "${name.trim()}"`);
  if (id && store.eventFilter) store.set({ eventFilter: [...store.eventFilter, id] });
}
/** (D690) A new theme that some events are under, whatever chapters they are in. */
export async function themeFromEvents(ids: readonly string[]): Promise<void> {
  const name = await store.askText('New theme', 'Its name (travellers, trade: events of any chapter can be under it)', '', 'Create theme');
  if (!name?.trim()) return;
  store.beginGesture();
  const id = store.execute((wd) => cmd.createEventGroup(wd, name.trim(), undefined, { theme: true }));
  if (id) store.execute((wd) => cmd.addEventsToGroup(wd, [...ids], id));
  store.endGesture(false, `New theme "${name.trim()}"`);
  if (id && store.eventFilter) store.set({ eventFilter: [...store.eventFilter, id] });
}

export async function renameChapterAsked(id: string): Promise<void> {
  const g = store.world?.get('event_group', id);
  if (!g) return;
  const what = isTheme(g) ? 'theme' : 'chapter', n = await store.askText(`Rename ${what}`, `New name of the ${what}`, g.name, 'Rename');
  if (n?.trim() && n.trim() !== g.name) store.execute((wd) => cmd.updateEventGroup(wd, id, { name: n.trim() }));
}

export function deleteChapterNow(id: string): void {
  const w = store.world!, n = chapterNode(w, id);
  if (!n) return;
  const up = n.parent ? w.get('event_group', n.parent)?.name : null;
  leaveDeleted(id);
  if (!w.get('event_group', id)) store.result(`The ${n.theme ? 'theme' : 'chapter'} “${n.row.name}” deleted: ${up && !n.theme ? `its events go into “${up}”` : 'its events stay'} (Undo brings it back).`);
}

/** One place up or down among those beside it. */
export function stepChapter(id: string, by: -1 | 1): void {
  const w = store.world!, n = chapterNode(w, id);
  if (!n) return;
  const beside = chapterTree(w).filter((x) => x.parent === n.parent && x.theme === n.theme).map((x) => x.id), i = beside.indexOf(id), j = i + by;
  if (j < 0 || j >= beside.length) return;
  const before = by < 0 ? beside[j] : beside[j + 1] ?? null;
  store.execute((wd) => cmd.moveChapter(wd, id, n.parent ?? '', before));
}
/** Where a chapter dragged would go, over another: beside it or inside it (a theme only among the themes; never inside itself). `share`: how far down the other. */
export function placeByChapter(id: string, over: string, share: number): 'on' | 'above' | 'below' | null {
  const w = store.world!, it = chapterNode(w, id), at = chapterNode(w, over);
  if (!it || !at || it.theme !== at.theme || chapterPath(w, over).some((g) => g.id === id)) return null;
  return share < 0.3 || (at.theme && share < 0.5) ? 'above' : share > 0.7 || at.theme ? 'below' : 'on';
}
/** It put there. `open`: the chapters inside the other stand under it, so that under it is the first of those. */
export function putByChapter(id: string, over: string, where: 'on' | 'above' | 'below', open: boolean): void {
  const w = store.world!, at = chapterNode(w, over)!, beside = chapterTree(w).filter((n) => n.parent === at.parent && n.theme === at.theme && n.id !== id).map((n) => n.id);
  if (where === 'on') {
    store.execute((wd) => cmd.moveChapter(wd, id, at.id));
    if (!open) store.result(`“${chapterName(id)}” now inside “${at.row.name}”.`, { label: 'Undo', run: () => store.undo() });
  } else if (where === 'below' && open && at.inside.some((x) => x !== id)) store.execute((wd) => cmd.moveChapter(wd, id, at.id, at.inside.find((x) => x !== id)));
  else store.execute((wd) => cmd.moveChapter(wd, id, at.parent ?? '', where === 'above' ? at.id : beside[beside.indexOf(at.id) + 1] ?? null));
}
/** The one after a chapter, beside it (so that one taken out of it stands just under it). */
function nextTo(id: string): string | null {
  const w = store.world!, n = chapterNode(w, id)!, beside = chapterTree(w).filter((x) => x.parent === n.parent && x.theme === n.theme).map((x) => x.id);
  return beside[beside.indexOf(id) + 1] ?? null;
}

/** The right-click menu of a chapter or theme, wherever it is shown. `more`: lines of the place itself, put first after its own. */
export function chapterMenu(id: string, more: MenuItem[] = []): MenuItem[] {
  const w = store.world!, n = chapterNode(w, id);
  if (!n) return [];
  const what = n.theme ? 'theme' : 'chapter', beside = chapterTree(w).filter((x) => x.parent === n.parent && x.theme === n.theme).map((x) => x.id), i = beside.indexOf(id);
  const over = i > 0 && !n.theme ? beside[i - 1] : null;
  return [
    ...(store.chapter === id ? [{ label: 'Back to the whole story', testId: 'chapter-whole', run: () => enterChapter(null) } satisfies MenuItem] : [{ label: 'Go into it', testId: 'chapter-enter', run: () => enterChapter(id) } satisfies MenuItem]),
    { label: n.theme ? 'Read it' : 'Read this chapter', testId: 'chapter-read', run: () => store.openHome(id) },
    // (On the project's home no timeline is seen.)
    ...(store.home ? [] : [{ label: 'Its years on the timeline', testId: 'chapter-fit', run: () => fitChapter(id) } satisfies MenuItem]),
    ...more, 'divider',
    { label: 'New event in it…', testId: 'track-new-event', run: () => { store.newEventGroup = id; store.set({ dialog: 'new-event' }); } },
    ...(n.theme ? [] : [{ label: 'New chapter inside it…', testId: 'chapter-new-inside', run: () => void newChapterAsked(id) } satisfies MenuItem]),
    'divider',
    { label: 'Rename…', testId: 'track-rename', run: () => void renameChapterAsked(id) },
    { label: 'Colour…', testId: 'track-colour', run: () => askColour(n.row.color, (color) => store.execute((wd) => cmd.updateEventGroup(wd, id, { color }))) },
    statusItem('chapter', [id]),
    { label: 'Move up', disabled: i <= 0, testId: 'track-move-up', run: () => stepChapter(id, -1) },
    { label: 'Move down', disabled: i >= beside.length - 1, testId: 'track-move-down', run: () => stepChapter(id, 1) },
    ...(over ? [{ label: `Put it inside “${w.get('event_group', over)!.name}”`, testId: 'chapter-in', run: () => store.execute((wd) => cmd.moveChapter(wd, id, over)) } satisfies MenuItem] : []),
    ...(n.parent ? [{ label: `Out of “${w.get('event_group', n.parent)!.name}”`, testId: 'chapter-out', run: () => store.execute((wd) => cmd.moveChapter(wd, id, chapterNode(wd, n.parent!)!.parent ?? '', nextTo(n.parent!))) } satisfies MenuItem] : []),
    { label: n.theme ? 'Make it a chapter' : 'Make it a theme', testId: 'chapter-theme', run: () => store.execute((wd) => cmd.updateEventGroup(wd, id, { theme: !n.theme })) },
    // (D604, scale-2) One whose events only overlap by their dates (a year's independences in a long war).
    { label: 'Events inside longer ones', checked: !cmd.groupsApart(w).has(id), testId: 'track-nesting', run: () => store.execute((wd) => cmd.setGroupApart(wd, id, !cmd.groupsApart(wd).has(id))) },
    'divider',
    { label: `Delete the ${what} (its events stay)`, danger: true, testId: 'track-delete', run: () => deleteChapterNow(id) },
  ];
}

/** The computer's colour chooser, from a menu. */
export function askColour(now: string, take: (colour: string) => void): void {
  const el = document.createElement('input');
  el.type = 'color'; el.value = now; el.style.position = 'fixed'; el.style.opacity = '0';
  document.body.appendChild(el);
  el.addEventListener('change', () => { take(el.value); el.remove(); });
  el.addEventListener('blur', () => setTimeout(() => el.remove(), 500));
  el.click();
}
