// What is done to shots (D527 to D529): made, copied, moved, renamed, deleted, chosen; the shot last worked on; when a
// shot was last exported. One home for the Shots list, the Shot timeline's clips, their right-click menus, the Shot menu
// and the keys, so each does the same.
import { store, type MenuItem } from './store.ts';
import * as cmd from '../domain/commands.ts';
import { add, compare, fromStore, fromJSONValue, type Instant, type Precision } from '../core-time/index.ts';
import { cameraAt, dateAt, defaultShot, shotTransitions, timeAt, type Ease, type ShotSettings, type ExportFormat } from '../presentation/sequence.ts';
import { eventsOver, filmNow, justAfter, movingFilm } from '../presentation/film-moves.ts';
import { planVideo } from '../presentation/video-encoder.ts';
import type { Camera } from '../render-engine/camera.ts';
import { isBaseEvent, MAIN_BRANCH, undated } from '../world-model/schema.ts';
import { parseJSON } from '../temporal-engine/engine.ts';
import { chapterNode, inChapter, chapterTree, chapterWithin, homeChapter, isTheme, UNSORTED } from '../domain/chapters.ts';
import { chapterNow, spanNow } from './chapter.ts';
import { eventsHere } from './events-here.ts';
import { openHere } from './components/ContextMenu.tsx';
import { statusItem } from './status.tsx';
import { diaryItem } from './diary.ts';
import type { World } from '../world-model/world.ts';

/** The shots in their order (the order of the list and of the clips). */
export function shotsInOrder(w: World) {
  return w.all('sequence').sort((a, b) => a.created_seq - b.created_seq);
}
export const settingsOf = (row: { settings: string } | null | undefined): ShotSettings | null => (row ? parseJSON<ShotSettings | null>(row.settings, null) : null);
/** (D9008) A shot to be drawn: its settings as the history stands now (how long it stands at its ends is worked out from it). */
export const filmOf = (row: { settings: string } | null | undefined): ShotSettings | null => { const st = settingsOf(row); return st && store.world ? filmNow(store.world, store.engineFor(st.branch), st) : st; };

/** (present-32, D527) A shot stepped by its keys: a frame, with Shift a second; Home and End go to its ends. */
export function stepShot(sh: ShotSettings, e: { key: string; shiftKey: boolean }): void {
  const by = (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? Math.max(1, Math.round(sh.fps)) : 1);
  store.set({ shotFrame: e.key === 'Home' ? 0 : e.key === 'End' ? sh.frames - 1 : Math.max(0, Math.min(sh.frames - 1, store.shotFrame + by)), presentCamera: null, playing: false });
}

// ---- the shot last worked on (present-24)
const LAST_KEY = (projectId: string) => `mapmaker.lastShot.${projectId}`;
export function rememberShot(id: string | null): void {
  if (!id || !store.projectId) return;
  try { localStorage.setItem(LAST_KEY(store.projectId), id); } catch { /* (not kept) */ }
}
/** The shot last worked on in this project, if it is still there; else the first. */
export function shotToOpen(w: World): string | null {
  let last: string | null = null;
  try { last = store.projectId ? localStorage.getItem(LAST_KEY(store.projectId)) : null; } catch { /* (none) */ }
  if (last && w.get('sequence', last)) return last;
  return shotsInOrder(w)[0]?.id ?? null;
}

/** A shot chosen: its first frame, on its own map. */
export function chooseShot(id: string): void {
  const st = settingsOf(store.world?.get('sequence', id));
  // (D518, journeys-2) A shot of another map makes that map the one worked on fully, its layer with it.
  store.chooseShot(id, st?.spaceId, { playing: false });
  rememberShot(id);
}

/** (D674) A shot looked at from another room than Presentation: its map, the date it begins and what its camera sees there; it is the one Presentation opens with. */
export function goToShot(id: string): void {
  const s = store, st = filmOf(s.world?.get('sequence', id));
  if (!st) return;
  if (st.spaceId !== s.spaceId && s.world!.get('map_space', st.spaceId)) s.openMap(st.spaceId);
  s.set({ shotId: id, shotFrame: 0, presentCamera: null });
  rememberShot(id);
  // (A map of space keeps its own view: its camera is another.)
  const sp = s.world!.get('map_space', s.spaceId);
  if (sp && sp.kind !== 'space') s.setCamera(cameraAt(st, 0));
  s.setTime(dateAt(st, 0));
}
/** (D674) The moment in view: in Presentation the shot's own at the frame shown, else the project's date. */
export function momentInView(): Instant {
  const st = store.mode === 'present' ? filmOf(store.world?.get('sequence', store.shotId ?? '')) : null;
  return st ? timeAt(st, store.shotFrame) : store.time;
}
/** (D9008) The date in view as it is said: while a film stands at one of its ends, its first or its last date. */
export function dateInView(): Instant {
  const st = store.mode === 'present' ? filmOf(store.world?.get('sequence', store.shotId ?? '')) : null;
  return st ? dateAt(st, store.shotFrame) : store.time;
}
/** The first frame of a shot that shows a moment, or null where its dates do not reach it. */
export function frameAt(st: ShotSettings, t: Instant): number | null {
  const last = st.frames - 1;
  if (compare(t, timeAt(st, 0)) < 0 || compare(t, timeAt(st, last)) > 0) return null;
  let lo = 0, hi = last;
  while (lo < hi) { const m = (lo + hi) >> 1; if (compare(timeAt(st, m), t) >= 0) hi = m; else lo = m + 1; }
  return lo;
}
/** (D674) In Presentation, the shot stepped to a moment; where its dates do not reach it, that is said, with the first shot that has it. */
export function showInShot(t: Instant, name: string): void {
  const s = store, w = s.world!, st = filmOf(w.get('sequence', s.shotId ?? '')), at = st && frameAt(st, t);
  if (at !== null) { s.set({ shotFrame: at, presentCamera: null, playing: false }); return; }
  for (const row of shotsInOrder(w)) {
    const other = filmOf(row), k = other && frameAt(other, t);
    if (k === null) continue;
    s.toast(`“${name}” is not in this shot.`, 'info', { label: `Open “${row.name}”`, run: () => { chooseShot(row.id); store.set({ shotFrame: k }); } });
    return;
  }
  s.toast(`“${name}” is in no shot yet.`, 'info');
}
/** Presentation, with this shot. */
export function openShot(id: string): void { store.setPage('shots'); chooseShot(id); }

// ---- when a shot was exported (present-80): kept on this computer, the project unchanged
const EXPORTED_KEY = (projectId: string) => `mapmaker.exported.${projectId}`;
export function exportedAt(shotId: string): number | null {
  if (!store.projectId) return null;
  try { const m = JSON.parse(localStorage.getItem(EXPORTED_KEY(store.projectId)) ?? '{}') as Record<string, number>; return typeof m[shotId] === 'number' ? m[shotId] : null; } catch { return null; }
}
export function noteExported(projectId: string | null, shotId: string): void {
  if (!projectId) return;
  try {
    const m = JSON.parse(localStorage.getItem(EXPORTED_KEY(projectId)) ?? '{}') as Record<string, number>;
    m[shotId] = Date.now();
    localStorage.setItem(EXPORTED_KEY(projectId), JSON.stringify(m));
  } catch { /* (not kept) */ }
}

// ---- whether this computer can make an MP4 (session-11): asked once
let mp4: boolean | null = null;
export function askMp4(): void {
  if (mp4 !== null || typeof window === 'undefined') return;
  mp4 = false;
  planVideo('mp4', 1920, 1080, 24, 'good').then((p) => { mp4 = !('error' in p); }, () => { mp4 = false; });
}

// ---- new shots
/**
 * A new shot: the event chosen's dates (named as its source, journeys-19); else from where the last shot ends, a year
 * (present-62); its size, frame rate, file, date detail and grid as the shot chosen before (present-20); a new one as
 * an MP4 film where this computer can make one (session-11).
 */
/** (D682) Where a shot begins that is made of a saved view: its map, date, camera and layers. */
export interface ShotStart { name: string; space: string; at: Instant; branch: string; camera: Camera; layers?: string[] }
/** `from`: (words-35) an event by its id, or 'date' for the date viewed; a saved view; left out, the event chosen if any. */
export function createShot(from?: string | ShotStart): string | null {
  const s = store, w = s.world;
  if (!w) return null;
  const shots = shotsInOrder(w);
  const before = settingsOf(s.shotId ? w.get('sequence', s.shotId) : null) ?? settingsOf(shots[shots.length - 1]);
  const own = typeof from === 'object' ? from : null, first = own?.at ?? s.time;
  let start: Instant = first, end: Instant = add(first, 365), fromEvent: string | undefined;
  const evId = own || from === 'date' ? null : (from as string | undefined) ?? (s.selection?.kind === 'event' ? s.selection.id : null);
  // (D689: one with no date yet says nothing of when.)
  const chosen = evId ? w.get('event', evId) : null, ev = chosen && !undated(chosen) ? chosen : null;
  if (ev && !isBaseEvent(ev.id)) {
    start = fromStore(ev.start_day, ev.start_ms);
    end = ev.end_day !== null ? fromStore(ev.end_day, ev.end_ms ?? 0) : add(start, 30);
    if (s.engine) end = eventsOver(w, s.engine, s.spaceId, [ev.id], end);
    fromEvent = ev.id;
  } else if (!own && from !== 'date') {
    const last = settingsOf(shots[shots.length - 1]);
    // (D9008) What changed on the last shot's last date was shown there: this one goes on from just after it.
    if (last) { start = fromJSONValue(last.time[last.time.length - 1].at); end = add(start, 365); if (last.spaceId === s.spaceId) start = justAfter(start); }
  }
  const settings = defaultShot(own?.space ?? s.spaceId, own?.camera ?? s.camera, start, end, before?.fps ?? 24);
  if (own?.layers) settings.layers = own.layers;
  // (A shot shows the timeline being viewed when it is made, D150.)
  if ((own?.branch ?? s.branch) !== MAIN_BRANCH) settings.branch = own?.branch ?? s.branch;
  if (fromEvent) settings.fromEvent = fromEvent;
  // (D676) Made in a chapter, it tells that chapter (an event's own, where that is inside it).
  const now = chapterNow(), inIt = now && now !== UNSORTED && !isTheme(w.get('event_group', now)) ? now : null;
  if (inIt && !chapterWithin(w, inIt).has(shotChapter(w, settings) ?? '')) settings.chapter = inIt;
  if (before) {
    settings.width = before.width; settings.height = before.height; settings.graticule = before.graticule;
    if (before.format) settings.format = before.format;
    if (before.videoQuality) settings.videoQuality = before.videoQuality;
    if (before.galaxyDrawing) settings.galaxyDrawing = before.galaxyDrawing;
    const p = before.overlays.find((o) => o.kind === 'date')?.datePrecision;
    if (p) settings.overlays = settings.overlays.map((o) => (o.kind === 'date' ? { ...o, datePrecision: p } : o));
    if (!before.overlays.some((o) => o.kind === 'date')) settings.overlays = settings.overlays.filter((o) => o.kind !== 'date');
  } else if (mp4) settings.format = 'mp4' as ExportFormat;
  const name = own ? own.name : ev && !isBaseEvent(ev.id) ? ev.name : `Shot ${shots.length + 1}`;
  // (D9008, border moves) Its borders move by default: it stands a moment before its first change, and gives the last its whole time.
  const film = s.engine ? movingFilm(w, s.engine, settings) : settings;
  const id = s.execute((wd) => cmd.createSequence(wd, name, film));
  if (id) { s.set({ shotId: id, shotFrame: 0, presentCamera: null }); rememberShot(id); }
  return id ?? null;
}

/**
 * A timelapse of the whole history (improvement pass): from the first change to the last, at an even pace (a second for
 * every eight years, 10 s to 2 min), the date shown to the year, every change animated.
 */
export function wholeHistoryShot(openIt = false): string | null {
  // (D676) In a chapter: the whole of that chapter.
  // (D522) Made by the store, as the History menu makes it too: framed on the land that changes, brought up to date when
  // made again; a new one as an MP4 film where this computer can make one (session-11).
  const now = chapterNow(), span = now && now !== UNSORTED ? spanNow(now) : null;
  const id = store.shotOfWholeHistory(openIt, mp4 ? 'mp4' : undefined, now && span ? { id: now, ...span, events: eventsHere().filter((e) => inChapter(store.world!, e.id, now)).map((e) => e.id) } : undefined);
  if (id) rememberShot(id);
  return id;
}

// ---- one shot
export function duplicateShot(id: string): void {
  const row = store.world?.get('sequence', id);
  if (!row) return;
  const copy = store.execute((w) => cmd.duplicateSequence(w, id, `${row.name} (copy)`));
  if (copy && store.mode === 'present') chooseShot(copy); else if (copy) store.set({ shotId: copy });
}

/** (present-22) Deleted at once, no question: Undo brings it back (the user's rule for Delete). */
export function deleteShot(id: string): void {
  const row = store.world?.get('sequence', id);
  if (!row) return;
  store.execute((w) => cmd.deleteSequence(w, id));
  if (store.shotId === id) store.set({ shotId: null, playing: false });
  store.result(`Deleted the shot “${row.name}”. Undo brings it back.`);
}

/** A shot moved one place earlier (-1) or later (1) in the order. */
export function moveShot(id: string, by: -1 | 1): void {
  const w = store.world;
  if (!w) return;
  const ids = shotsInOrder(w).map((r) => r.id), at = ids.indexOf(id), to = at + by;
  if (at < 0 || to < 0 || to >= ids.length) return;
  [ids[at], ids[to]] = [ids[to], ids[at]];
  store.execute((wd) => cmd.orderSequences(wd, ids));
}

/** (present-10) A shot dragged to another place: before the shot `beforeId` (null: at the end). */
export function moveShotTo(id: string, beforeId: string | null): void {
  const w = store.world;
  if (!w || id === beforeId) return;
  const ids = shotsInOrder(w).map((r) => r.id).filter((x) => x !== id);
  const at = beforeId ? ids.indexOf(beforeId) : ids.length;
  ids.splice(at < 0 ? ids.length : at, 0, id);
  if (ids.join() === shotsInOrder(w).map((r) => r.id).join()) return;
  store.execute((wd) => cmd.orderSequences(wd, ids));
}

export function renameShot(id: string, name: string): void {
  const row = store.world?.get('sequence', id), n = name.trim();
  if (row && n && n !== row.name) store.execute((w) => cmd.updateSequence(w, id, { name: n }));
}
export async function renameShotAsked(id: string): Promise<void> {
  const row = store.world?.get('sequence', id);
  if (!row) return;
  const name = await store.askText('Rename shot', 'The shot\'s name', row.name, 'Rename');
  if (name) renameShot(id, name);
}

/** (present-11) A shot's right-click menu, in the list and on its clip: as maps have. */
export function shotMenu(id: string): MenuItem[] {
  const w = store.world;
  if (!w) return [];
  const ids = shotsInOrder(w).map((r) => r.id), at = ids.indexOf(id), tells = w.get('event_group', shotChapter(w, settingsOf(w.get('sequence', id))) ?? '')?.name;
  return [
    { label: 'Rename…', run: () => void renameShotAsked(id), testId: 'shot-menu-rename' },
    { label: 'Duplicate', run: () => duplicateShot(id), testId: 'shot-menu-duplicate' },
    statusItem('shot', [id]),
    diaryItem({ kind: 'shot', id }),
    'divider',
    { label: 'Move up', run: () => moveShot(id, -1), disabled: at <= 0, testId: 'shot-menu-up' },
    { label: 'Move down', run: () => moveShot(id, 1), disabled: at < 0 || at >= ids.length - 1, testId: 'shot-menu-down' },
    'divider',
    { label: 'Export…', run: () => { chooseShot(id); store.setPage('export'); }, testId: 'shot-menu-export' },
    'divider',
    ...(chapterTree(w).some((n) => !n.theme) ? [{ label: tells ? `Tells “${tells}”: another chapter…` : 'Put in a chapter…', run: () => openHere(() => chaptersFor(id), 'The chapter it tells'), testId: 'shot-menu-chapter' }, 'divider'] satisfies MenuItem[] : []),
    { label: 'Delete', run: () => deleteShot(id), danger: true, shortcut: 'Delete', testId: 'shot-menu-delete' },
  ];
}

// ---- the chapter a shot tells (D676)
/** The one given to it; else that of the event it was made from. (None: a chapter no longer there, a shot of no event.) */
export function shotChapter(w: World, st: ShotSettings | null): string | null {
  if (!st) return null;
  if (st.chapter !== undefined) return st.chapter && chapterNode(w, st.chapter) ? st.chapter : null;
  return st.fromEvent && w.get('event', st.fromEvent) ? homeChapter(w, st.fromEvent) : null;
}
/** Whether a shot belongs to the chapter gone into: told by it or by one inside it; one of no chapter, where its years meet the chapter's. */
export function shotIn(w: World, st: ShotSettings | null, chapter: string): boolean {
  const own = shotChapter(w, st);
  if (chapter === UNSORTED) return !own;
  if (own) return chapterWithin(w, chapter).has(own);
  // (One taken out of its chapter by hand is in none, whatever its years.)
  const span = st && st.chapter === undefined ? spanNow(chapter) : null;
  return !!span && compare(dateAt(st!, 0), span.to) <= 0 && compare(dateAt(st!, st!.frames - 1), span.from) >= 0;
}
/** Which chapter it tells, asked in a menu where the shot's own stands. */
function chaptersFor(id: string): MenuItem[] {
  const w = store.world!, st = settingsOf(w.get('sequence', id)), now = shotChapter(w, st);
  const give = (chapter: string) => () => { store.execute((wd) => ({ ...cmd.updateSequence(wd, id, { settings: { ...settingsOf(wd.get('sequence', id))!, chapter } }), label: chapter ? `A shot of “${wd.get('event_group', chapter)?.name}”` : 'A shot of no chapter' })); };
  return [
    { label: 'No chapter', checked: !now, testId: 'shot-chapter-none', run: give('') },
    'divider',
    ...chapterTree(w).filter((n) => !n.theme).map((n): MenuItem => ({ label: n.row.name, checked: n.id === now, indent: n.depth > 0, testId: `shot-chapter-${n.row.name}`, run: give(n.id) })),
  ];
}
