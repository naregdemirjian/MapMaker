// What is done to shots (D527 to D529): made, copied, moved, renamed, deleted, chosen; the shot last worked on; when a
// shot was last exported. One home for the Shots list, the Shot timeline's clips, their right-click menus, the Shot menu
// and the keys, so each does the same.
import { useSyncExternalStore } from 'react';
import { store, type MenuItem } from './store.ts';
import * as cmd from '../domain/commands.ts';
import { add, compare, fromStore, fromJSONValue, type Instant, type Precision } from '../core-time/index.ts';
import { cameraAt, defaultShot, shotTransitions, timeAt, type Ease, type ShotSettings, type ExportFormat } from '../presentation/sequence.ts';
import { planVideo } from '../presentation/video-encoder.ts';
import { isBaseEvent, MAIN_BRANCH } from '../world-model/schema.ts';
import { parseJSON } from '../temporal-engine/engine.ts';
import type { World } from '../world-model/world.ts';

/** The shots in their order (the order of the list and of the clips). */
export function shotsInOrder(w: World) {
  return w.all('sequence').sort((a, b) => a.created_seq - b.created_seq);
}
export const settingsOf = (row: { settings: string } | null | undefined): ShotSettings | null => (row ? parseJSON<ShotSettings | null>(row.settings, null) : null);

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
  const s = store, st = settingsOf(s.world?.get('sequence', id));
  if (!st) return;
  if (st.spaceId !== s.spaceId && s.world!.get('map_space', st.spaceId)) s.openMap(st.spaceId);
  s.set({ shotId: id, shotFrame: 0, presentCamera: null });
  rememberShot(id);
  // (A map of space keeps its own view: its camera is another.)
  const sp = s.world!.get('map_space', s.spaceId);
  if (sp && sp.kind !== 'space') s.setCamera(cameraAt(st, 0));
  s.setTime(timeAt(st, 0));
}
/** (D674) The moment in view: in Presentation the shot's own at the frame shown, else the project's date. */
export function momentInView(): Instant {
  const st = store.mode === 'present' ? settingsOf(store.world?.get('sequence', store.shotId ?? '')) : null;
  return st ? timeAt(st, store.shotFrame) : store.time;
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
  const s = store, w = s.world!, st = settingsOf(w.get('sequence', s.shotId ?? '')), at = st && frameAt(st, t);
  if (at !== null) { s.set({ shotFrame: at, presentCamera: null, playing: false }); return; }
  for (const row of shotsInOrder(w)) {
    const other = settingsOf(row), k = other && frameAt(other, t);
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
/** `from`: (words-35) an event by its id, or 'date' for the date viewed; left out, the event chosen if any. */
export function createShot(from?: string): string | null {
  const s = store, w = s.world;
  if (!w) return null;
  const shots = shotsInOrder(w);
  const before = settingsOf(s.shotId ? w.get('sequence', s.shotId) : null) ?? settingsOf(shots[shots.length - 1]);
  let start: Instant = s.time, end: Instant = add(s.time, 365), fromEvent: string | undefined;
  const evId = from === 'date' ? null : from ?? (s.selection?.kind === 'event' ? s.selection.id : null);
  const ev = evId ? w.get('event', evId) : null;
  if (ev && !isBaseEvent(ev.id)) {
    start = fromStore(ev.start_day, ev.start_ms);
    end = ev.end_day !== null ? fromStore(ev.end_day, ev.end_ms ?? 0) : add(start, 30);
    fromEvent = ev.id;
  } else if (from !== 'date') {
    const last = settingsOf(shots[shots.length - 1]);
    if (last) { start = fromJSONValue(last.time[last.time.length - 1].at); end = add(start, 365); }
  }
  const settings = defaultShot(s.spaceId, s.camera, start, end, before?.fps ?? 24);
  // (A shot shows the timeline being viewed when it is made, D150.)
  if (s.branch !== MAIN_BRANCH) settings.branch = s.branch;
  if (fromEvent) settings.fromEvent = fromEvent;
  if (before) {
    settings.width = before.width; settings.height = before.height; settings.graticule = before.graticule;
    if (before.format) settings.format = before.format;
    if (before.videoQuality) settings.videoQuality = before.videoQuality;
    if (before.galaxyDrawing) settings.galaxyDrawing = before.galaxyDrawing;
    const p = before.overlays.find((o) => o.kind === 'date')?.datePrecision;
    if (p) settings.overlays = settings.overlays.map((o) => (o.kind === 'date' ? { ...o, datePrecision: p } : o));
    if (!before.overlays.some((o) => o.kind === 'date')) settings.overlays = settings.overlays.filter((o) => o.kind !== 'date');
  } else if (mp4) settings.format = 'mp4' as ExportFormat;
  const name = ev && !isBaseEvent(ev.id) ? ev.name : `Shot ${shots.length + 1}`;
  const id = s.execute((wd) => cmd.createSequence(wd, name, settings));
  if (id) { s.set({ shotId: id, shotFrame: 0, presentCamera: null }); rememberShot(id); }
  return id ?? null;
}

/**
 * A timelapse of the whole history (improvement pass): from the first change to the last, at an even pace (a second for
 * every eight years, 10 s to 2 min), the date shown to the year, every change animated.
 */
export function wholeHistoryShot(openIt = false): string | null {
  // (D522) Made by the store, as the History menu makes it too: framed on the land that changes, brought up to date when
  // made again; a new one as an MP4 film where this computer can make one (session-11).
  const id = store.shotOfWholeHistory(openIt, mp4 ? 'mp4' : undefined);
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
  const ids = shotsInOrder(w).map((r) => r.id), at = ids.indexOf(id);
  return [
    { label: 'Rename…', run: () => void renameShotAsked(id), testId: 'shot-menu-rename' },
    { label: 'Duplicate', run: () => duplicateShot(id), testId: 'shot-menu-duplicate' },
    'divider',
    { label: 'Move up', run: () => moveShot(id, -1), disabled: at <= 0, testId: 'shot-menu-up' },
    { label: 'Move down', run: () => moveShot(id, 1), disabled: at < 0 || at >= ids.length - 1, testId: 'shot-menu-down' },
    'divider',
    { label: 'Export…', run: () => { chooseShot(id); store.setPage('export'); }, testId: 'shot-menu-export' },
    'divider',
    { label: 'Delete', run: () => deleteShot(id), danger: true, shortcut: 'Delete', testId: 'shot-menu-delete' },
  ];
}

// ---- each shot's small picture (present-63): taken from the preview once it rests on the shot, kept on this computer
const PICS_KEY = (projectId: string) => `mapmaker.shotPics.${projectId}`;
let pics: { project: string | null; map: Record<string, string> } = { project: null, map: {} };
const listeners = new Set<() => void>();
function picsNow(): Record<string, string> {
  const p = store.projectId;
  if (pics.project !== p) {
    let map: Record<string, string> = {};
    try { map = p ? (JSON.parse(localStorage.getItem(PICS_KEY(p)) ?? '{}') as Record<string, string>) : {}; } catch { /* (none) */ }
    pics = { project: p, map };
  }
  return pics.map;
}
export function shotPicture(id: string): string | undefined { return picsNow()[id]; }
export function useShotPictures(): Record<string, string> {
  return useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, picsNow);
}
let picTimer: ReturnType<typeof setTimeout> | undefined;
/** The preview's frame, a moment after it was drawn at rest, made into the shot's small picture. */
export function scheduleShotPicture(id: string, canvas: HTMLCanvasElement, r: { x: number; y: number; w: number; h: number }): void {
  clearTimeout(picTimer);
  picTimer = setTimeout(() => {
    if (store.shotId !== id || store.playing || !canvas.isConnected || r.w < 4 || r.h < 4) return;
    const c = document.createElement('canvas');
    c.width = 96; c.height = Math.max(8, Math.round((96 * r.h) / r.w));
    const g = c.getContext('2d');
    if (!g) return;
    try { g.drawImage(canvas, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height); } catch { return; }
    const url = c.toDataURL('image/jpeg', 0.7), p = store.projectId;
    if (!p || picsNow()[id] === url) return;
    pics = { project: p, map: { ...picsNow(), [id]: url } };
    try { localStorage.setItem(PICS_KEY(p), JSON.stringify(pics.map)); } catch { /* (not kept: too much) */ }
    for (const f of listeners) f();
  }, 900);
}
