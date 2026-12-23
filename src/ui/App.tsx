import { TILES_MISSING } from '../terrain/missing.ts';
import { removeItems } from './story-state.ts';
import { CalendarDialog } from './components/CalendarDialog.tsx';
import { MoveEventsDialog } from './components/MoveEvents.tsx';
import { StatisticsDialog } from './components/StatisticsDialog.tsx';
import { FlatSendDialog } from './components/FlatSend.tsx';
import { FlatBringInDialog } from './components/FlatBringIn.tsx';
import { LinkedFilesDialog, EditInDialog } from './components/FlatLinked.tsx';
import { watchLinks } from './linked.ts';
import { FlatLibraryDialog } from './components/FlatLibrary.tsx';
import { FlatLookDialog } from './components/FlatLooks.tsx';
import { ColourSwatches } from './components/ColourSwatches.tsx';
import { BranchesDialog } from './components/Branches.tsx';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { StudioBar, StatusBar } from './shell/Shell.tsx';
import { PlanLine, PlanPortal } from './plan/PlanNotes.tsx';
import './plan/plan-keys.ts';
import { DockArea } from './shell/Dock.tsx';
import { hasTools } from './shell/studios.ts';
import { arrowStep, stepDate } from '../core-time/steps.ts';
import { add, fromApproxYear, toApproxYear, instant, MS_PER_DAY } from '../core-time/index.ts';
import { calendarNow } from './calendar-now.ts';
import { useStore, store } from './store.ts';
import { stepChange as stepStarChange, starTimelineSlim } from './star/StarTimeline.tsx';
import { leaveStage } from './change-stage.ts';
import { putDown } from './look-hand.ts';
import { setPageKeys, controlsKey, useEscapeCloses, somethingOpen } from './keys.ts';
import { allHere } from './events-here.ts';
import { eventFilterSet } from './chapter.ts';
import { eventShown } from '../domain/commands.ts';
import { hasDate } from '../world-model/schema.ts';
import { chooseAllFlat, flatEditKey } from './flat-tool.ts';
import { countriesOf } from './components/SplitMerge.tsx';
import { TopBar, useOneRow } from './shell/Bars.tsx';
import { Messages, BusyCover } from './components/Messages.tsx';
import { ToolOptions } from './shell/Tools.tsx';
import { BuildBar, buildToolsLeft } from './components/FlatBuild.tsx';
import { drawingNow } from './panels/DrawingLooks.tsx';
import { QuickStart } from './panels/Properties.tsx';
import { ShortcutsDialog } from './shell/MenuBar.tsx';
import { DetailTestDialog } from './components/DetailTest.tsx';
import { PrepareHeightsDialog } from './components/PrepareHeights.tsx';
import { PosterDialog } from './components/PosterDialog.tsx';
import { atHome, commandForKey, penHasPoints, runCommand, STAR_MENUS } from './commands.ts';
import { Home } from './home/Home.tsx';
import { menuKeys, openBarMenu } from './shell/MenuBar.tsx';
import { toolForKey, toolsFor } from './tools.ts';
import { ShowDialog } from './components/ShowDialog.tsx';
import { SeaLevelDialog } from './components/SeaLevelDialog.tsx';
import { SkyLookDialog } from './components/SkyLook.tsx';
import { SolarRowDialog } from './components/SolarRow.tsx';
import { BorderShiftsDialog } from './components/BorderShifts.tsx';
import { DiaryDialog } from './panels/Diary.tsx';
import { FindWindow } from './find/Find.tsx';
import { EditPrompt, NewEventDialog, VersionsDialog, HealthDialog, DataSourcesDialog, OfflineNotice, ElsewhereNotice, AskDialog } from './components/Dialogs.tsx';
import { PlanetStudio } from './components/PlanetStudio.tsx';
import { GalaxyStudio } from './components/GalaxyStudio.tsx';
import { LabelStyleDialog } from './components/LabelStyles.tsx';
import { AddCountriesDialog } from './components/AddCountries.tsx';
import { AddCitiesDialog } from './components/Cities.tsx';
import { ImportBordersDialog } from './components/ImportBorders.tsx';
import { SettingsDialog } from './components/Settings.tsx';
import { NewLayerDialog } from './components/Features.tsx';
import { DataExportDialog } from './components/DataExport.tsx';
import { EventTypesDialog } from './components/EventTypes.tsx';
import { MergeDialog } from './components/SplitMerge.tsx';
import { GiveRegionsDialog } from './components/Regions.tsx';
import { ZonesDialog } from './components/Reach.tsx';
import { ProjectsPage } from './components/ProjectsPage.tsx';
import { LinkDialog, goLinkBack } from './components/Links.tsx';
import { OwnBodyDialog } from './components/OwnSystem.tsx';
import { deleteChapterNow } from './chapter-acts.ts';
import { PeriodBox } from './components/PeriodBox.tsx';
import { deletePeriodsNow, openPeriodBox } from './period-acts.ts';
import { standsAt } from './period-draft.ts';
import { ContextMenu, deleteEntitiesAsked, deleteEventsAsked, deleteChanges, deleteFeaturesAsked, deleteThingsAsked } from './components/ContextMenu.tsx';
import { stepOut } from './timeline/Path.tsx';
import { HistoryPlayer } from './components/Timeline.tsx';
import { renameEvent } from './timeline/acts.ts';
import { ShotPlayer } from './components/Presentation.tsx';
import { currentShot } from './components/MapView.tsx';
import { giveKey } from './give-keys.ts';
import { deleteShot, stepShot } from './shot-actions.ts';
import { StarWorkspace, StarShotsScreen, starFoldClass } from './star/StarWorkspace.tsx';
import { AddStarsDialog } from './star/StarDialogs.tsx';
import { ImportStarsDialog } from './star/ImportStars.tsx';
import { ReframeDialog } from './star/Reframe.tsx';
import { NetworkDialog } from './star/Routes.tsx';
import { ThemeGallery } from './star/Style.tsx';
import { NewMapDialog } from './components/MapGallery.tsx';
import { DialogFrame } from './shell/DialogFrame.tsx';
import { spaceDown, spaceHeld, spaceUp } from './gestures.ts';

/** Help › Getting started, as a window (Escape closes it, as every window, D497). */
function GettingStarted() {
  const close = () => store.set({ dialog: null });
  // (dialogs-105, D556) The usual frame: a × at the top right, the title in the head; Close at the bottom too.
  return <DialogFrame title="Getting started" testId="getting-started-dialog" className="getting-started" onClose={close}><QuickStart /><div className="modal-actions"><button onClick={close}>Close</button></div></DialogFrame>;
}

/** The story line's tools by their letters (as written on their buttons). */
const STORY_KEYS: Record<string, 'select' | 'note' | 'text' | 'link'> = { v: 'select', n: 'note', t: 'text', l: 'link' };

/** The keys the globe flies with (W A S D, R F, the arrows) and its clock's Space. */
const GLOBE_KEYS = new Set(['w', 'a', 's', 'd', 'r', 'f', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ']);

/** Ctrl+A (input-14): everything of the page chosen: the Timeline's events, a flat map's things, a map's countries. */
function chooseAll(): void {
  const page = store.pageNow();
  if (page === 'timeline') {
    // (D689) Only what is shown: with a chapter gone into, or one hidden, Delete must not reach what is out of sight.
    const shown = eventFilterSet(), all = allHere().filter((e) => eventShown(store.world!, e.id, shown)), first = all.filter(hasDate).at(-1) ?? all.at(-1);
    if (first) store.set({ multi: { kind: 'event', ids: all.map((e) => e.id) }, selection: { kind: 'event', id: first.id }, storyItem: null });
    return;
  }
  if (chooseAllFlat()) return;
  const ids = countriesOf(store.world!).map((e) => e.id);
  if (ids.length) store.set({ multi: { kind: 'entity', ids }, selection: { kind: 'entity', id: ids[ids.length - 1] } });
}

/** The star map's four rooms: Alt+1 to Alt+4. */
function starRoomKey(e: KeyboardEvent): boolean {
  if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !/^Digit[1-4]$/.test(e.code)) return false;
  const n = Number(e.code.slice(5));
  if (n === 4) store.set({ mode: 'present', contextMenu: null }); else store.setStarMode((['stars', 'territory', 'style'] as const)[n - 1]);
  return true;
}
/** Alt and a menu's letter opens that menu of the bar (shell-81; D620: of the star map's own bar too, D609). */
function barKey(e: KeyboardEvent, menus?: typeof STAR_MENUS): boolean {
  if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !/^Key[A-Z]$/.test(e.code)) return false;
  const letter = e.code.slice(3).toLowerCase(), keys = menuKeys(), id = menus ? menus.find((m) => keys[m.id] === letter)?.id : Object.keys(keys).find((k) => keys[k] === letter);
  return !!id && openBarMenu(id);
}
/** (D683) The keys on the project's home: the window's own (its menus, its rooms, the way back). None of the map's or the lists' under it. */
function homeKey(e: KeyboardEvent): 'used' | 'mine' {
  const star = store.onStarMap;
  if (e.key === 'Escape' && store.home === 'read') { store.leaveReading(); return 'used'; }
  if (star && starRoomKey(e)) return 'used';
  if (barKey(e, star ? STAR_MENUS : undefined)) return 'used';
  const c = star && e.altKey && /^Digit[1-9]$/.test(e.code) ? null : commandForKey(e);
  if (c) { runCommand(c); return 'used'; }
  // (Never the browser's own save, print or search in its place, nor the whole window's words turned blue.)
  if ((e.ctrlKey || e.metaKey) && /^[aspf]$/i.test(e.key)) {
    const page = e.key.toLowerCase() === 'a' ? document.querySelector('.story-page') : null;
    if (page) getSelection()?.selectAllChildren(page);
    return 'used';
  }
  return (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && store.walk(e.key === 'ArrowLeft' ? -1 : 1) ? 'used' : 'mine';
}

/**
 * (starmap-4, -20, -70, -99) The star screen's keys, as in the studios: Space plays and stops the history (in Shots, the
 * shot); the left and right arrows step the date; ',' and '.' go to the previous and next change; Alt+1 to Alt+4 the
 * four tabs; Home the whole map; Ctrl+F (as Ctrl+K) opens Find.
 */
function starKeys(e: KeyboardEvent, mod: boolean): void {
  if (mod && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'f') { e.preventDefault(); store.set({ palette: !store.palette }); return; }
  if (mod) return;
  if (starRoomKey(e) || barKey(e, STAR_MENUS)) { e.preventDefault(); return; }
  // (D683) The project's home.
  if (e.altKey && !e.shiftKey && e.code === 'Digit0') { e.preventDefault(); store.openHome(); return; }
  if (e.altKey) return;
  if (e.key === ' ' && !e.shiftKey) {
    e.preventDefault();
    if (e.repeat) return;
    if (store.mode === 'world') store.togglePlay(); else if (store.shotId) store.set({ playing: !store.playing });
    return;
  }
  if (e.key === 'Home') { e.preventDefault(); store.goHome(); return; }
  if (store.mode !== 'world') return;
  if (e.key === ',' || e.key === '.') { e.preventDefault(); stepStarChange(e.key === '.' ? 1 : -1); return; }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    const t = store.time;
    if (!Number.isFinite(t.day)) return;
    e.preventDefault();
    if (store.timePlaying) store.stopPlay();
    store.setTime(arrowStep(t, e.key === 'ArrowRight' ? 1 : -1, e, calendarNow()));
  }
}

/** (starmap-1) The widths a star map's columns were dragged to, and the timeline's height (a folded panel keeps its strip). */
function starSizeVars(s: typeof store): React.CSSProperties | undefined {
  const z = s.starSizes, v: Record<string, string> = {};
  const lw = s.mode !== 'world' ? z.plw : s.starMode === 'style' ? z.slw : z.lw;
  if (lw && !s.starFold.left) v['--lw'] = `${lw}px`;
  if (z.rw && !s.starFold.right) v['--rw'] = `${z.rw}px`;
  if (starTimelineSlim(s)) v['--bh'] = '46px'; else if (z.bh) v['--bh'] = `${z.bh}px`;
  return v as React.CSSProperties;
}

export function App() {
  const s = useStore();
  // (D548, feedback-45) Photographs or finer heights not downloaded: said once, on the bottom line.
  useEffect(() => {
    const said = () => store.toast('No internet, it seems: the map\'s photographs and finer heights wait until they can be downloaded; it shows what it has meanwhile.', 'info');
    window.addEventListener(TILES_MISSING, said);
    return () => window.removeEventListener(TILES_MISSING, said);
  }, []);
  // (D640) The linked files of the project open: asked after every two seconds while there are any.
  useEffect(() => watchLinks(), []);
  useEffect(() => {
    s.loadApp().catch((e: Error) => s.toast(`Cannot reach the Map Maker service: ${e.message}`, 'error'));
    // The app's say in the shared routing of keys (keys.ts, D497), which decides whose each key is: with a window, a
    // studio or a menu open no key comes to the listeners here at all.
    setPageKeys({
      cover: (e) => (store.world && atHome() ? homeKey(e) : null),
      // (input-28) The globe's flying keys and its Space work as soon as the Globe view is shown, not only after a
      // click on it: the globe is given the keyboard and the key.
      first: (e) => {
        if (!store.world || store.onStarMap || !store.globeShown() || e.ctrlKey || e.metaKey || e.altKey) return false;
        if (!GLOBE_KEYS.has(e.key.toLowerCase())) return false;
        const c = document.querySelector<HTMLCanvasElement>('.map-main .globe-panel canvas, .globe-panel canvas');
        if (!c || e.target === c) return false;
        c.focus({ preventScroll: true });
        c.dispatchEvent(new KeyboardEvent('keydown', { key: e.key, code: e.code, shiftKey: e.shiftKey, repeat: e.repeat }));
        return true;
      },
      // Escape backs out one step a press (input-10): what plays stops; then what is half-drawn is given up (the map's
      // own listeners); then what is chosen is let go; last, Select is in hand. Recording stays on, and so does the
      // Border pen's kept draft. (The star map's screen has its own such ladder.)
      stop: () => {
        if (!store.world || store.onStarMap) return false;
        if (store.mode === 'world' && store.historyPlay.on) { store.set({ historyPlay: { ...store.historyPlay, on: false } }); store.setTime(store.time); return true; }
        // (D7003) Border changes alone on the Looks page's stage: back on the map.
        if (putDown() || leaveStage()) return true;
        if (store.mode !== 'world' && store.playing) { store.set({ playing: false }); return true; }
        return false;
      },
      letGo: () => {
        if (!store.world || store.onStarMap || store.globeShown()) return;
        // (D7005) Several designed together: back to the one.
        if (store.pageNow() === 'looks' && store.selection && (store.also || (store.multi && store.multi.ids.length > 1))) { store.set({ multi: null }); return; }
        if (store.selection || store.multi) { store.set({ selection: null, multi: null }); return; }
        // (D685) On the Timeline page: the years back to all of the chapter, then out of the chapter.
        if (store.pageNow() === 'timeline' && store.timelineView === 'tracks') { stepOut(); return; }
        if (store.mode === 'world' && hasTools(store.pageNow()) && store.tool !== 'select') store.set({ tool: 'select' });
      },
      // (A window's Ctrl+Z takes back only what was done since it opened, never something on the map behind it.)
      undoMark: () => store.journal.head,
      undo: () => store.undo(),
      redo: () => store.redo(),
    });
    const key = (e: KeyboardEvent) => {
      // A key typed into a box, or the own key of the control that has the keyboard (a list's arrows), is no shortcut.
      // (A tick box or a slider just used has no use for Ctrl+Z, Delete or a tool's letter: those still work there.)
      if (controlsKey(e)) return;
      const mod = e.ctrlKey || e.metaKey;
      // (D482) A star map's screen has the keys of its own map view; only undo and redo are shared.
      if (store.onStarMap) {
        if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); store.undo(); }
        if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) { e.preventDefault(); store.redo(); }
        // (Ctrl+A never turns the whole window's words blue; in the Stars mode it chooses every star, StarMapView.)
        if (mod && !e.altKey && e.key.toLowerCase() === 'a') e.preventDefault();
        // (dialogs-110, D552) The keyboard shortcuts, here too.
        if (!mod && !e.altKey && e.key === '?') { e.preventDefault(); store.set({ dialog: 'shortcuts' }); }
        starKeys(e, mod);
        return;
      }
      // (flatcity-25, -28) A flat map's copy, paste and nudge keys, before the commands' and the date's.
      if (!store.pending && store.mode === 'world' && flatEditKey(e)) { e.preventDefault(); return; }
      // (The arrows and Enter go on from there.)
      if (barKey(e)) { e.preventDefault(); return; }
      // The commands' shortcuts (with the border pen, undo and redo act on the draft being drawn only, never on the project).
      if (!store.pending) {
        const c = commandForKey(e);
        if (c) { e.preventDefault(); c.run(store); return; }
        // (D496) With the Border pen in hand Ctrl+Z only takes back points of its own drawing (the user's rule): with
        // none to take back it says so, and where the map's own Undo is, instead of seeming broken.
        if (mod && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z' && store.tool === 'pen' && store.mode === 'world' && !penHasPoints(store)) {
          e.preventDefault();
          store.toast('No border points to take back. Undo at the top undoes changes to the map.');
          return;
        }
        // (input-14) Ctrl+A chooses everything of the page: the events on the Timeline, the things of a flat map, the
        // countries of any other map. (Before, it turned the words of the whole window blue.)
        if (mod && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'a') {
          e.preventDefault();
          if (store.world && store.mode === 'world') chooseAll();
          return;
        }
        // A plain letter takes its tool in hand (while nothing is being drawn or asked, in a page that draws on the map).
        const page = store.pageNow();
        // (D548, shell-32) 1, 2, 3…: the map's views in the View button's order; ` the next one. (Not on the Timeline
        // page, whose small map has its views in its ☰.)
        // (words-11, -12) With a tool that gives land in hand on History, 1–9 and 0 choose who gets it, I the country under the pointer.
        if (!store.globeShown() && giveKey(e, page)) { e.preventDefault(); return; }
        if (store.world && !mod && !e.altKey && !e.shiftKey && page !== 'timeline' && (/^[1-9]$/.test(e.key) || e.key === '`')) {
          const views = store.viewsNow().filter((v) => !v.disabled);
          const all = store.viewsNow(), now = all.findIndex((v) => v.on);
          const want = e.key === '`' ? views[(views.indexOf(all[now]) + 1) % Math.max(1, views.length)] : all[Number(e.key) - 1];
          if (want && !want.disabled && all.length > 1) { e.preventDefault(); store.chooseView(want.id); return; }
        }
        // (D551, views-102) Alt+←: back down the link last gone up.
        if (e.key === 'ArrowLeft' && e.altKey && !mod && goLinkBack()) { e.preventDefault(); return; }
        // (D547, properties-27) F2: the name of the thing chosen, ready for typing at the top of Properties.
        if (e.key === 'F2' && !mod && store.selection?.kind === 'period') { e.preventDefault(); openPeriodBox(store.selection.id, standsAt(store.selection.id)); return; }
        if (e.key === 'F2' && !mod && store.selection && ['entity', 'event', 'layer', 'group', 'chapter'].includes(store.selection.kind)) {
          e.preventDefault();
          // (D686) An event on the Timeline page: its boxes where it stands.
          if (store.selection.kind === 'event') renameEvent(store.selection.id); else { store.openPanel('properties'); store.set({ focusName: store.focusName + 1 }); }
          return;
        }
        // (input-26, D497) The story line's four tools have letters too: V Choose, N Note, T Words, L Line.
        if (page === 'timeline' && store.timelineView === 'story' && store.world && !mod && !e.altKey && STORY_KEYS[e.key.toLowerCase()]) {
          e.preventDefault();
          store.set({ storyTool: STORY_KEYS[e.key.toLowerCase()] });
          return;
        }
        // (Not in the Globe view, D439: the letters there fly the camera, and drawing is for the flat views.)
        if (!store.globeShown() && (page === 'map' || page === 'history' || page === 'looks') && store.world && !mod && !e.altKey && e.key.length === 1) {
          const t = toolForKey(e.key, store.world, store.spaceId, page);
          if (t) { e.preventDefault(); store.set({ tool: t.id }); return; }
        }
      }
      // (On the globe, D444, the other keys are the globe's own: none reaches the map, its date or its lists.)
      if ((e.target as HTMLElement)?.closest?.('.globe-panel')) return;
      // Space: history plays or pauses (world-building), or the shot (presentation). (Not under the Globe view, D439:
      // each of history's dates would draw the map for the globe again; Space on the globe runs its own clock.)
      if (e.key === ' ' && !store.globeShown() && !mod && !e.altKey && !store.pending) {
        e.preventDefault();
        // (input-9: only the first press; a key held a moment too long would switch it on and off again and again.)
        if (e.repeat) return;
        // (D504, input-4) Held, Space is a moving hand on the map, the Timeline and the story line; a quick tap that
        // moved nothing plays or pauses, as before, as it is let go.
        spaceDown();
      }
      // (journeys-25, D497, D678) Alt+← goes back through what was opened, a step at a time, Alt+→ forward again.
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.altKey && !mod && !e.shiftKey && store.walk(e.key === 'ArrowLeft' ? -1 : 1)) { e.preventDefault(); return; }
      // (present-32, D527) In Presentation the arrows step the shot a frame (with Shift, a second); Home and End go to its ends.
      if (store.mode === 'present' && store.shotId && !mod && !e.altKey && !store.pending && (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End')) {
        const sh = currentShot();
        if (sh) { e.preventDefault(); stepShot(sh, e); return; }
      }
      // (present-23, D528) Delete (or Backspace) in Presentation: the shot chosen, at once; Undo brings it back.
      if ((e.key === 'Delete' || (e.key === 'Backspace' && !mod && !e.altKey)) && store.mode === 'present' && store.shotId && !store.pending && !store.selection) {
        e.preventDefault();
        deleteShot(store.shotId);
        return;
      }
      // Left and right arrows step the date viewed: a day; Ctrl, a week; Ctrl+Shift, a month; Ctrl+Shift+Alt, a year.
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && store.mode === 'world' && !store.pending) {
        const t = store.time;
        if (Number.isFinite(t.day)) {
          e.preventDefault();
          if (store.historyPlay.on) store.set({ historyPlay: { ...store.historyPlay, on: false } });
          // (D521, timeline-45) On the Timeline page a plain arrow steps by a small mark of the ruler (a fiftieth of the
          // years in view, rounded): a day barely moved the playhead with centuries in view. The keys with Ctrl as before.
          const plain = !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey;
          if (plain && store.pageNow() === 'timeline' && store.timelineView === 'tracks') {
            const span = (store.timeline.end - store.timeline.start) / 50, d = e.key === 'ArrowRight' ? 1 : -1;
            const days = span * 365.2425;
            const unit = [1, 7, 30.436875, 91.3, 365.2425, 5 * 365.2425, 10 * 365.2425, 25 * 365.2425, 50 * 365.2425, 100 * 365.2425, 500 * 365.2425, 1000 * 365.2425].find((u) => u >= days * 0.7) ?? days;
            store.setTime(unit < 365 ? add(t, d * Math.round(unit)) : (() => { const y = fromApproxYear(toApproxYear(t) + d * unit / 365.2425); return instant(Math.round(y.day + y.ms / MS_PER_DAY)); })());
          } else store.setTime(arrowStep(t, e.key === 'ArrowRight' ? 1 : -1, e, calendarNow()));
        }
      }
      // (D539, history-93) Page Up and Page Down: a year back or on (a box being typed in keeps its own).
      if ((e.key === 'PageUp' || e.key === 'PageDown') && store.mode === 'world' && !store.pending && !mod && !e.altKey && !e.shiftKey && Number.isFinite(store.time.day)) {
        e.preventDefault();
        if (store.historyPlay.on) store.set({ historyPlay: { ...store.historyPlay, on: false } });
        store.setTime(stepDate(store.time, 'year', e.key === 'PageDown' ? 1 : -1, calendarNow()));
        return;
      }
      // Delete: everything chosen in the lists (the Border points tool uses Delete for points). Backspace too
      // (input-11: a Mac laptop's delete key sends it), but for a drawing tool in hand, where it only takes back points.
      const page = store.pageNow();
      const backspace = e.key === 'Backspace' && !mod && !e.altKey && (store.tool === 'select' || !hasTools(page)) && (page !== 'timeline' || store.storyTool === 'select');
      if ((e.key === 'Delete' || backspace) && store.tool !== 'vertex' && store.mode !== 'present' && !store.pending) {
        // (In the Looks studio, a drawing chosen of the country designed is what goes, D251.)
        const dn = page === 'looks' ? drawingNow() : null;
        if (dn) { e.preventDefault(); store.removeDrawing(dn.owner, dn.drawing.id); return; }
        // (On the story line, D379: the thing placed that is chosen. Only while the story line is what is seen and
        // nothing was chosen since, D497: before, Delete on another page, or after choosing an event in the list,
        // removed the note chosen earlier, out of sight, and left what was chosen.)
        const ents = store.chosen('entity'), evs = store.chosen('event'), chs = store.chosen('change'), shapes = store.chosen('feature');
        const story = page === 'timeline' && store.timelineView === 'story' && !store.selection && !store.multi;
        if (story && store.storyItem && !store.storyItem.startsWith('line:')) { e.preventDefault(); removeItems([store.storyItem]); return; }
        // (No question asked, D376: undo brings it back.)
        if (store.also) { e.preventDefault(); deleteThingsAsked([...ents, ...shapes]); }
        else if (ents.length) { e.preventDefault(); deleteEntitiesAsked(ents, false); } else if (evs.length) { e.preventDefault(); deleteEventsAsked(evs, false); } else if (chs.length) { e.preventDefault(); deleteChanges(chs); } else if (shapes.length) { e.preventDefault(); deleteFeaturesAsked(shapes); }
        else if (store.selection?.kind === 'chapter') { e.preventDefault(); deleteChapterNow(store.selection.id); }
        else if (store.selection?.kind === 'period') { e.preventDefault(); deletePeriodsNow([store.selection.id]); }
      }
    };
    // (input-34, D497, D678) The mouse's Back and Forward side buttons: the same.
    const side = (e: MouseEvent) => {
      if ((e.button !== 3 && e.button !== 4) || somethingOpen()) return;
      if (store.walk(e.button === 3 ? -1 : 1)) e.preventDefault();
    };
    window.addEventListener('keydown', key);
    const keyUp = (e: KeyboardEvent) => {
      if (e.key !== ' ' || !spaceHeld()) return;
      if (!spaceUp()) return;
      if (store.mode === 'world') { const p = store.historyPlay; store.set({ historyPlay: { ...p, on: !p.on } }); if (p.on) store.setTime(store.time); }
      else if (store.shotId) store.set({ playing: !store.playing });
    };
    window.addEventListener('keyup', keyUp);
    window.addEventListener('mouseup', side);
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('keyup', keyUp); window.removeEventListener('mouseup', side); };
  }, []);

  const oneRow = useOneRow();
  if (!s.world) return <><ProjectsPage /><PlanPortal /><AskDialog /><ElsewhereNotice /><ContextMenu /><Messages />{s.busy && <BusyCover text={s.busy} />}</>;
  const page = s.pageNow();
  // (D390) On a flat map the building tools and their choices are at the left: no bars for them along the top.
  const left = buildToolsLeft(s);

  // (D482) A star map has a screen of its own (the star-maps overhaul, D452 to D481): its modes Stars, Territory, Style
  // and Shots along the top; every other map has the studios.
  const star = s.onStarMap;
  const sharedLook = (el: React.ReactElement) => (star ? createPortal(el, document.body) : el);
  return (
    <div className={`${star ? (s.mode === 'world' ? `app star-screen star-ws star-${s.starMode}` : 'app star-screen mode-present') : `app mode-${s.mode} page-${page}`}${s.bare ? ' bare' : ''}${s.home ? ' at-home' : ''}${star ? starFoldClass(s.starFold) : ''}`} style={star && !s.bare ? starSizeVars(s) : undefined}>
      {star ? (s.mode === 'world' ? <StarWorkspace /> : <StarShotsScreen />) : <>
        <TopBar />
        {/* (D501) The map alone: the menu bar stays, the studios' bar, the tools' bars and the status line go. */}
        {!s.bare && !oneRow && <StudioBar />}
        {!s.bare && page === 'map' && !left && <BuildBar />}
        {/* (D198) The options bar keeps its row whichever tool is in hand, Select too: the map never moves when the tool
            changes (flatcity-108 hid it with Select, and the map jumped by its height at each change of tool).
            (looks-48, D553) Not in the Globe view, where tools do not draw. */}
        {/* (space-115, D583) Nor where Select is the only tool in Map Studio (maps of space, blank planets): the rail is gone there too. */}
        {!s.bare && hasTools(page) && !s.globeShown() && (!left || s.recordEventId) && !(page === 'map' && s.world && toolsFor(s.world, s.spaceId, 'map').every((t) => t.id === 'select')) && <div className="options-slot"><ToolOptions /><PlanLine /></div>}
        <DockArea />
        {!s.bare && <StatusBar />}
        <HistoryPlayer />
        <ShotPlayer />
      </>}
      {s.home && sharedLook(<Home />)}
      <PlanPortal />
      <EditPrompt />
      {sharedLook(<PeriodBox />)}
      <ColourSwatches />
      {/* ((D609) The menus too: the star screen's menu bar opens the same menus as the main screen's, drawn alike.) */}
      {sharedLook(<ContextMenu />)}
      {/* (dialogs-64) The windows the star screen shares with the studios look the same there: drawn outside its own styles. */}
      {s.dialog === 'projects' && sharedLook(<ProjectsPage over />)}
      {s.dialog === 'planet-studio' && <PlanetStudio />}
      {s.dialog === 'galaxy-studio' && <GalaxyStudio />}
      {s.dialog === 'new-event' && <NewEventDialog />}
      {s.dialog === 'new-layer' && <NewLayerDialog />}
      {s.dialog === 'data-export' && <DataExportDialog />}
      {s.dialog === 'event-types' && <EventTypesDialog />}
      {s.dialog === 'show' && <ShowDialog />}
      {s.dialog === 'sea-level' && <SeaLevelDialog />}
      {s.dialog === 'calendar' && <CalendarDialog />}
      {s.dialog === 'move-events' && <MoveEventsDialog />}
      {s.dialog === 'statistics' && <StatisticsDialog />}
      {s.dialog === 'flat-send' && <FlatSendDialog />}
      {s.dialog === 'flat-bring' && <FlatBringInDialog />}
      {s.dialog === 'flat-linked' && <LinkedFilesDialog />}
      {s.dialog === 'flat-edit-in' && <EditInDialog />}
      {s.dialog === 'flat-library' && <FlatLibraryDialog />}
      {s.dialog === 'flat-look' && <FlatLookDialog />}
      {s.dialog === 'branches' && <BranchesDialog />}
      {s.dialog === 'sky-look' && <SkyLookDialog />}
      {s.dialog === 'solar-row' && <SolarRowDialog />}
      {s.dialog === 'border-shifts' && <BorderShiftsDialog key={s.shiftsFor ?? ''} />}
      {s.dialog === 'merge' && <MergeDialog />}
      {s.dialog === 'give-regions' && <GiveRegionsDialog />}
      {s.dialog === 'zones' && <ZonesDialog />}
      {s.dialog === 'versions' && sharedLook(<VersionsDialog />)}
      {s.dialog === 'diary' && sharedLook(<DiaryDialog />)}
      <FindWindow />
      {s.dialog === 'health' && sharedLook(<HealthDialog />)}
      {s.dialog === 'data-sources' && <DataSourcesDialog />}
      {s.dialog === 'settings' && <SettingsDialog />}
      {s.dialog === 'shortcuts' && <ShortcutsDialog />}
      {s.dialog === 'detail-test' && <DetailTestDialog />}
      {s.dialog === 'prepare-heights' && <PrepareHeightsDialog />}
      {s.dialog === 'poster' && <PosterDialog />}
      {s.dialog === 'getting-started' && <GettingStarted />}
      {s.dialog === 'link-map' && <LinkDialog />}
      {s.dialog === 'own-body' && <OwnBodyDialog />}
      {s.dialog === 'label-style' && <LabelStyleDialog onClose={() => s.set({ dialog: null })} />}
      {s.dialog === 'add-countries' && <AddCountriesDialog onClose={() => s.set({ dialog: null })} />}
      {s.dialog === 'add-cities' && <AddCitiesDialog onClose={() => s.set({ dialog: null })} />}
      {s.dialog === 'import-borders' && <ImportBordersDialog onClose={() => s.set({ dialog: null })} />}
      {s.dialog === 'add-stars' && s.onStarMap && <AddStarsDialog />}
      {s.dialog === 'import-stars' && s.onStarMap && <ImportStarsDialog />}
      {s.dialog === 'reframe' && s.onStarMap && <ReframeDialog />}
      {s.dialog === 'network' && s.onStarMap && <NetworkDialog />}
      {s.dialog === 'themes' && s.onStarMap && <ThemeGallery />}
      {s.dialog === 'new-world' && <NewMapDialog />}
      {/* (D614) A line of text asked for is over every window (it is asked from them, as Save a copy elsewhere does). */}
      <AskDialog />
      <OfflineNotice />
      <ElsewhereNotice />
      <Messages />
      {s.busy && <BusyCover text={s.busy} />}
    </div>
  );
}
