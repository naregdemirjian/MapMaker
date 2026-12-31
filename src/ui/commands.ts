// Every command of the interface in one list (D197): its name, its shortcut, when it can be used, what it
// does. The menu bar is drawn from it, the keyboard runs it, and the list of shortcuts is read from it, so a
// command has one home and one description.
import { manyChosen } from './look-edit.ts';
import { isBaseEvent } from '../world-model/schema.ts';
import { globeScope, type ViewId } from './map-views.ts';
import { store, type AppStore, type MenuItem, type DialogName } from './store.ts';
import { STUDIOS, PAGES, PANELS, closableOn, panelOn, panelFits } from './shell/studios.ts';
import { panelSeen } from './shell/aside.ts';
import { holderOf, VIEWER } from './shell/dock.ts';
import { matches, type KeyLike } from './shell/shortcuts.ts';
import { stepChange } from './components/Timeline.tsx';
import { deleteEntitiesAsked, deleteEventsAsked, deleteChanges, deleteFeaturesAsked, deleteThingsAsked, openHere, openMenu } from './components/ContextMenu.tsx';
import { deleteChapterNow } from './chapter-acts.ts';
import { deletePeriodsNow, newPeriodHere } from './period-acts.ts';
import { savedViews } from '../domain/views.ts';
import { hasBorderMoves } from '../domain/border-switches.ts';
import { openMapMoves } from './border-move-ui.ts';
import { openView, saveViewAsked, showViews, viewDate, viewItems } from './saved-views.ts';
import { basemapSourceOf, isSpaceMap, terrainSourceOf, simOf, spaceSettingsOf } from '../world-model/world-settings.ts';
import { renameMapAsked, copyMapNow, deleteMapNow } from './link-actions.ts';
import { add } from '../core-time/index.ts';
import { calendarNow } from './calendar-now.ts';
import { flatTakeBack } from './flat-tool.ts';
import { FLAT_TICKS, flatNow, setFlatTick } from './flat-views.ts';
import { helpTextsOn, setHelpTexts } from './help.ts';
import { removeItems, chosenItem, chosenItems, orderItem, duplicateItem, lockItems, storyNow } from './story-state.ts';
/** (D519, storyline-27) A thing placed on the story line is what is chosen (as the Delete key takes it, App.tsx). */
const storyPlaced = (s: AppStore) => (s.world ? chosenItem(s.world) : null);
/** (storyline-16) Every thing placed that is chosen (several, or the one). */
const storyAllChosen = (s: AppStore) => { const w = s.world; if (!w) return []; const ids = new Set(chosenItems()); return storyNow(w).items.filter((i) => ids.has(i.id)); };
const storyItemChosen = (s: AppStore) => s.pageNow() === 'charts' && !s.selection && !s.multi && !!s.storyItem && !s.storyItem.startsWith('line:');
import { Api } from './api.ts';
import { galaxyVolume } from '../space/galaxy-volume.ts';
import { canSize, offeredSizes, setUiSize, stepSize, uiSizeNow } from './ui-size.ts';
import { createShot, wholeHistoryShot, duplicateShot, deleteShot, shotsInOrder, chooseShot } from './shot-actions.ts';
import { copyLook, pasteLook, lookCopied, copyThing, pasteThing, lookThing, framable, frameThing, designNext } from './looks-stage.ts';
import { changeSubject } from './change-stage.ts';
import { strikeSubject } from './strike-stage.ts';
import { arrangementsOf, applyArrangement, keepArrangementAsked } from './shell/arrangements.ts';
import { sideColumn } from './shell/Dock.tsx';
import { guide, guiding } from './plan/guide.ts';
import { planBack, planNow } from './plan/plan.ts';
import { planAlone, planning, sidesNow, turn, workWindow } from './plan/turn.ts';
import { openCityLights, openGlobeLook } from './globe-state.ts';
import { hasGround } from './globe-paint.ts';
import { onlineConnected, onlineAuto, saveOnlineNow, setOnlineAuto, openOnlineWindow } from './online-now.ts';
import { wayToOpen } from './in-out.ts';

export interface Command {
  id: string;
  name: string;
  /** As written in menus. */
  shortcut?: string;
  /** The key is listened for elsewhere (with conditions of its own): shown, not run from here. */
  keyedElsewhere?: boolean;
  enabled?: (s: AppStore) => boolean;
  /** Whether it is in its menu at all now (a panel that cannot be opened in the page worked in is left out). */
  visible?: (s: AppStore) => boolean;
  checked?: (s: AppStore) => boolean;
  /** (flatcity-76, D584) Its name now, where it follows the map viewed (a city's districts). */
  nameNow?: (s: AppStore) => string;
  /** (D551, views-76) Why it is greyed now, said under it in the menu. */
  why?: (s: AppStore) => string | undefined;
  /** (D548, shell-32) A key that depends on the map (a view's number), shown beside it. */
  keyNow?: (s: AppStore) => string | undefined;
  /** (shell-76) In red, as a deleting line of the right-click menus. */
  danger?: boolean;
  /** (shell-70) Written under the line before it, indented. */
  indent?: boolean;
  /** (shell-116) A few quiet words at its right, as things stand now. */
  note?: (s: AppStore) => string | undefined;
  run: (s: AppStore) => void;
}

/** (On the project's home the room under it, be it Presentation, does not matter: runCommand goes on from there.) */
const world = (s: AppStore) => !!s.world && (s.mode === 'world' || !!s.home);
const space = (s: AppStore) => s.world?.get('map_space', s.spaceId);
/** (Map Studio, D4034) Whether a map is a planet of the user's own that has ground: its towns shine by night on the globe. */
const canLight = (sp: ReturnType<typeof space>): boolean => !!sp && globeScope(sp) === 'invented' && hasGround(sp);
// (A flat or city map is never the Earth's ground: no Earth heights or Earth guides in its menus.)
const earth = (s: AppStore) => { const sp = space(s); return !!sp && basemapSourceOf(sp) === 'natural-earth' && !flatNow(s); };
const dialog = (name: DialogName) => (s: AppStore) => s.set({ dialog: name });
const presenting = (s: AppStore) => s.mode === 'present' && !!s.world;
const shotOpen = (s: AppStore) => presenting(s) && !!s.shotId && !!s.world?.get('sequence', s.shotId);
const politicalChosen = (s: AppStore) => s.chosen('entity').filter((id) => { const t = s.world?.get('entity', id)?.type_id; return t === 'polity' || t === 'faction'; });

/** The date to compare with when comparing is switched on: the day before the last change (so the line shows what the map was before it), else a century earlier. */
export function defaultCompareTime(s: AppStore) {
  const last = s.engine?.lastChangeStart(s.time);
  if (last) return add(last, -1);
  const cal = calendarNow(), c = cal.toCivil(s.time);
  try { return cal.fromCivil({ year: c.year - 100, month: c.month, day: Math.min(c.day, cal.daysIn(c.year - 100, c.month)) }); } catch { return cal.fromCivil({ year: c.year - 100 }); }
}

/**
 * A panel in the Window menu (S1, D234): ticked while open in the page worked in. Chosen, a closed panel opens (where it
 * was last, else floating), one behind another tab comes to the front, and one in front closes.
 */
const panel = (id: string, name: string): Command => ({
  id: `panel-${id}`, name, visible: (s) => panelOn(id, s.pageNow()) && panelFits(id, s.pageNow(), space(s)), checked: (s) => s.panelOpen(id),
  // (shell-116) What a click does now: a panel in front closes; one behind another tab comes forward.
  note: (s) => (!holderOf(s.dockNow(), id) ? undefined : !panelSeen(id) ? 'bring forward' : closableOn(id, s.pageNow()) ? 'close' : undefined),
  // (D501: one in a folded column, out of sight, opens its column.)
  run: (s) => { if (panelSeen(id)) s.closePanel(id); else s.openPanel(id); },
});
// (shell-72, D553) In the Window menu the panels whose names are also studios' are called panels: Timeline, Looks, Time.
const PANEL_MENU_NAMES: Record<string, string> = { timeline: 'Timeline panel', looks: 'Looks panel', timebar: 'Time bar' };
const PANEL_COMMANDS = PANELS.filter((p) => p.id !== VIEWER).map((p) => ({ ...panel(p.id, PANEL_MENU_NAMES[p.id] ?? p.title), ...(p.id === 'countries' ? { nameNow: (s: AppStore) => (space(s)?.kind === 'plane' ? 'Districts' : p.title) } : {}) }));

/** (D439) The views there are, as the View menu names them. */
export const VIEW_KEYS: Partial<Record<ViewId, string>> = { map: 'Ctrl+1', terrain: 'Ctrl+2', globe: 'Ctrl+3' };
/** A solar system seen with its orbits (not side by side, not on the globe). */
const solarOrbits = (s: AppStore) => { const st = s.seenSpace(space(s)); return st?.catalogue === 'solar' && st.layout !== 'side-by-side' && s.viewNow() !== 'globe'; };
const ownHere = (s: AppStore) => spaceSettingsOf(space(s))?.own ?? null;
const VIEW_NAMES: Array<[ViewId, string]> = [['map', 'Plain map'], ['flat', 'Flat'], ['light', 'Light terrain'], ['terrain', 'Terrain'], ['globe', 'Globe'], ['orbits', 'Orbits'], ['row', 'Side by side'], ['3d', '3D'], ['chart', 'Chart'], ['picture', 'Picture']];

/** The Border pen's drawing on the map viewed has something to take back (D496). */
export const penHasPoints = (s: AppStore): boolean => !!s.draft && s.draft.spaceId === s.spaceId && s.draft.pieces.length > 0;

const inStudio = (s: AppStore) => !!s.undoNow().place;
const penInHand = (s: AppStore) => s.tool === 'pen' && world(s);
/**
 * What is being drawn has a point to take back, or a maker's try is shown (D498, citybuild-2): Undo takes that back
 * first, as the Border pen's does, not a kept change elsewhere while the line stays on the map. `doIt` false: only asks.
 */
function drawingBack(s: AppStore, doIt: boolean): boolean {
  if (!world(s) || !s.world || s.pending) return false;
  if (s.tool === 'sculpt' && s.riverDraft.length) { if (doIt) s.set({ riverDraft: s.riverDraft.slice(0, -1) }); return true; }
  if (flatTakeBack(doIt)) return true;
  return !!s.drawingBack?.(doIt);
}

/** The date box of the time bar taken in hand, its year selected: typing a year and Enter goes there. */
function typeTheYear(): void {
  const box = document.querySelector<HTMLInputElement>('input[data-testid="current-date"]');
  if (!box) return;
  box.focus();
  // (After the box has written the date in full, as it does when it gets the keyboard.)
  setTimeout(() => {
    const m = /-?\d+(?!.*\d)/.exec(box.value);
    if (m) box.setSelectionRange(m.index, m.index + m[0].length); else box.select();
  }, 0);
}

export const COMMANDS: Command[] = [
  // File
  // (D440) The projects as a popup over the open project, which stays open until another is chosen.
  // (shell-86, shell-87) Named for what it does; Ctrl+O. (start-42, D553) New project… in the File menu, with a key.
  { id: 'new-project', name: 'New project…', shortcut: 'Ctrl+Alt+N', run: (s) => s.showProjects(true) },
  { id: 'projects', name: 'Open or start a project…', shortcut: 'Ctrl+O', run: (s) => s.showProjects() },
  // (shell-49, D553) Everything is saved as it is made; this waits for the last change to be written and says so
  // (Ctrl+S keeps a version, dialogs-76).
  { id: 'save-now', name: 'Save now (saved as you work)', enabled: world, run: (s) => { void s.flush().then(() => { if (!s.savingStopped) s.result('All saved.'); }); } },
  { id: 'close-project', name: 'Close project', run: (s) => void s.closeProjectAsked() },
  { id: 'versions', name: 'Versions and backups…', run: dialog('versions') },
  { id: 'diary', name: 'Diary…', enabled: world, run: dialog('diary') },
  // (D11002) Saving online (online-now.ts): now, the project's own switch (both only while a drive is chosen), and the
  // window of the drives and online saves.
  { id: 'online-now', name: 'Save online now', visible: () => onlineConnected(), enabled: (s) => !!s.projectId && !!s.world, run: () => void saveOnlineNow() },
  { id: 'online-auto', name: 'Save online automatically', visible: () => onlineConnected(), enabled: (s) => !!s.projectId && !!s.world, checked: () => onlineAuto(), run: () => void setOnlineAuto(!onlineAuto()) },
  { id: 'online', name: 'Save online…', nameNow: () => (onlineConnected() ? 'Online saving…' : 'Save online…'), run: () => openOnlineWindow() },
  // (dialogs-76) A version kept at once, named after the last change, without opening the window.
  { id: 'save-version', name: 'Keep a version now', shortcut: 'Ctrl+S', enabled: (s) => !!s.projectId && !!s.world, run: (s) => void s.keepVersionNow() },
  // (D684) One window for all that comes in, one for all that goes out (in-out.ts); each way is a command of its own too, for Find.
  { id: 'import', name: 'Import…', enabled: (s) => !!wayToOpen('import', s), run: (s) => { const w = wayToOpen('import', s); if (w) command(w.command).run(s); } },
  { id: 'export', name: 'Export…', enabled: (s) => !!s.world && !!wayToOpen('export', s), run: (s) => { const w = wayToOpen('export', s); if (w) command(w.command).run(s); } },
  { id: 'import-borders', name: 'Import borders from files…', enabled: (s) => world(s) && !!space(s) && !isSpaceMap(space(s)), run: dialog('import-borders') },
  // (shell-109) Named for what it does; the window names the files and what they hold.
  { id: 'data-export', name: 'Export data for other programs…', enabled: (s) => !!s.world, run: dialog('data-export') },
  // (D360) The map as seen now, printed on a chosen paper at any size.
  // (flatcity-18) A flat or city map's layers for Photoshop, Illustrator, Inkscape, After Effects: also in File.
  { id: 'flat-send', name: 'Export for drawing programs…', enabled: (s) => !!s.world && space(s)?.kind === 'plane' && !isSpaceMap(space(s)), run: dialog('flat-send') },
  // (The flat maps' later step 2) GeoJSON, DXF, SVG and PSD files brought in as the map's things.
  { id: 'flat-bring', name: 'Import drawings and data…', enabled: (s) => !!s.world && space(s)?.kind === 'plane' && !isSpaceMap(space(s)), run: dialog('flat-bring') },
  // (D640) The round trip: pictures edited in other programs and files sent and kept linked.
  { id: 'flat-linked', name: 'Linked files…', enabled: (s) => !!s.projectId && !!s.world, run: dialog('flat-linked') },
  // (D909, the Galaxy Studio's step 6a) Galaxy maps too, where they are drawn in 3D: the galaxy through the final path.
  { id: 'export-poster', name: 'Export a poster…', enabled: (s) => !!s.world && !!space(s) && (!isSpaceMap(space(s)) || galaxyPosters(s)), run: dialog('poster') },
  // (session-23) The films, posters and data exported, found from any page (before, only right after an export).
  { id: 'show-exports', name: 'Show the exports folder', enabled: (s) => !!s.projectId,
    run: (s) => { void Api.showFolder(s.projectId!, 'exports').catch((e) => s.toast(`The exports folder could not be shown: ${e instanceof Error ? e.message : String(e)}`, 'error')); } },
  // Edit
  // The app's one Undo (D498): in a studio its own steps; while something is drawn, its last point (or the try shown);
  // else the project's last step. (With the Border pen in hand, undo takes back points of its drawing only, the user's
  // rule: with none to take back it is greyed, D496, and Ctrl+Z says where the map's own Undo is, App.tsx.)
  { id: 'undo', name: 'Undo', shortcut: 'Ctrl+Z', enabled: (s) => planning() ? planNow().line.past.length > 0 : (inStudio(s) ? s.undoNow().canUndo : penInHand(s) ? penHasPoints(s) : drawingBack(s, false) || s.undoNow().canUndo),
    run: (s) => { if (planning()) planBack(); else if (inStudio(s)) s.undo(); else if (penInHand(s)) s.penUndoPiece(); else if (!drawingBack(s, true)) s.undo(); } },
  { id: 'redo', name: 'Redo', shortcut: 'Ctrl+Y', enabled: (s) => planning() ? planNow().line.future.length > 0 : s.undoNow().canRedo || (!inStudio(s) && penInHand(s)), run: (s) => { if (planning()) planBack(true); else if (!inStudio(s) && penInHand(s)) s.penRedoPiece(); else s.redo(); } },
  // (continuity-14, D498) Right after a mistake Undo cannot mend: the versions and backups, found where Undo is.
  { id: 'versions-back', name: 'Go back to an earlier version…', run: dialog('versions') },
  { id: 'delete', name: 'Delete what is chosen', shortcut: 'Delete', keyedElsewhere: true, enabled: (s) => world(s) && (storyItemChosen(s) || s.chosen('entity').length > 0 || s.chosen('event').length > 0 || s.chosen('change').length > 0 || s.chosen('feature').length > 0 || s.selection?.kind === 'chapter' || s.selection?.kind === 'period'),
    run: (s) => { if (storyItemChosen(s)) { removeItems(chosenItems()); return; } const ents = s.chosen('entity'), evs = s.chosen('event'), chs = s.chosen('change'); if (s.also) deleteThingsAsked([...ents, ...s.chosen('feature')]); else if (ents.length) deleteEntitiesAsked(ents, false); else if (evs.length) deleteEventsAsked(evs, false); else if (chs.length) deleteChanges(chs); else if (s.chosen('feature').length) deleteFeaturesAsked(s.chosen('feature')); else if (s.selection?.kind === 'chapter') deleteChapterNow(s.selection.id); else if (s.selection?.kind === 'period') deletePeriodsNow([s.selection.id]); } },
  // (D522, storyline-28) A placed thing chosen on the story line: what its own menu does, in the Edit menu too.
  { id: 'story-duplicate', name: 'Duplicate', visible: (s) => storyItemChosen(s), enabled: (s) => storyPlaced(s)?.kind !== 'link', run: (s) => { const it = storyPlaced(s); if (it) duplicateItem(it); } },
  { id: 'story-front', name: 'Bring to the front', visible: (s) => storyItemChosen(s), run: (s) => { const it = storyPlaced(s); if (it) orderItem(it, true); } },
  { id: 'story-back', name: 'Send to the back', visible: (s) => storyItemChosen(s), run: (s) => { const it = storyPlaced(s); if (it) orderItem(it, false); } },
  // (storyline-16) With several chosen, all of them (all unlocked when all are locked).
  { id: 'story-lock', name: 'Lock in place', visible: (s) => storyItemChosen(s), enabled: (s) => storyAllChosen(s).some((i) => i.kind !== 'link'), checked: (s) => { const all = storyAllChosen(s).filter((i) => i.kind !== 'link'); return all.length > 0 && all.every((i) => 'locked' in i && !!i.locked); }, run: (s) => lockItems(storyAllChosen(s)) },
  { id: 'merge', name: 'Merge countries…', nameNow: (s) => (space(s)?.kind === 'plane' ? 'Merge districts…' : 'Merge countries…'), enabled: (s) => world(s) && politicalChosen(s).length >= 2, run: (s) => s.set({ dialog: 'merge', mergeIds: politicalChosen(s) }) },
  { id: 'design', name: 'Looks of what is chosen…', shortcut: 'Ctrl+D', enabled: (s) => !!s.selection, run: (s) => s.design() },
  // (D533, looks-11, -63, -90) The look copied and pasted; on the Looks page, Alone, the framing, the next country.
  { id: 'copy-look', name: 'Copy look', shortcut: 'Ctrl+Alt+C', enabled: (s) => world(s) && (politicalChosen(s).length > 0 || !!lookThing(s)), run: (s) => { if (lookThing(s)) copyThing(); else copyLook(s.selection?.kind === 'entity' ? s.selection.id : politicalChosen(s)[0]); s.notify(); } },
  { id: 'paste-look', name: 'Paste look', shortcut: 'Ctrl+Alt+V', enabled: (s) => world(s) && (politicalChosen(s).length > 0 || !!lookThing(s)) && !!lookCopied(), run: (s) => { if (lookThing(s) || manyChosen()) pasteThing(); else pasteLook(politicalChosen(s)); } },
  { id: 'stage-alone', name: 'Alone, or on the map', shortcut: 'A', visible: (s) => s.pageNow() === 'looks', enabled: (s) => !!s.world && (framable(s.world, s.selection) || !!changeSubject(s) || !!strikeSubject(s)), run: (s) => s.set(changeSubject(s) || strikeSubject(s) ? { changeOnMap: !s.changeOnMap } : { stageAlone: !s.stageAlone }) },
  { id: 'stage-frame', name: 'Frame what is designed', shortcut: 'F', visible: (s) => s.pageNow() === 'looks', enabled: (s) => !!s.world && framable(s.world, s.selection), run: () => { frameThing('middle'); } },
  { id: 'design-next', name: 'Looks of the next country', shortcut: ']', visible: (s) => s.pageNow() === 'looks', enabled: (s) => !!s.world, run: () => designNext(1) },
  { id: 'design-previous', name: 'Looks of the country before', shortcut: '[', visible: (s) => s.pageNow() === 'looks', enabled: (s) => !!s.world, run: () => designNext(-1) },
  { id: 'settings', name: 'Settings…', run: dialog('settings') },
  // View
  // (D439) The views of the map open: the same choices as the View button's, only those the map offers.
  // (planets-81) A key for each of a planet map's views: a look at the globe and back is one key each.
  ...VIEW_NAMES.map(([id, name]): Command => ({
    // (D530, mapstudio-21) Map, Terrain and Globe by Ctrl+1, 2, 3; (D548) 1, 2, 3 in the View button's order too.
    id: `view-${id}`, name, ...(id === 'map' ? { nameNow: (s: AppStore) => (isSpaceMap(space(s)) ? 'Map' : name) } : {}), ...(VIEW_KEYS[id] ? { shortcut: VIEW_KEYS[id] } : {}), visible: (s) => s.viewsNow().some((v) => v.id === id), enabled: (s) => s.viewsNow().some((v) => v.id === id && !v.disabled),
    checked: (s) => s.viewNow() === id, run: (s) => s.chooseView(id),
    why: (s) => s.viewsNow().find((v) => v.id === id)?.disabled,
    keyNow: (s) => { const i = s.viewsNow().findIndex((v) => v.id === id); return i >= 0 && i < 9 ? String(i + 1) : undefined; },
  })),
  // (D498, flatcity-5) A flat or city map's ticks: the close-up, the heights, the tilt. Ways to see it, no steps of Undo.
  ...FLAT_TICKS.map((t): Command => ({
    id: `flat-${t.id}`, name: t.name, visible: (s) => !!flatNow(s), checked: (s) => { const here = flatNow(s); return !!here && t.on(here.f); },
    run: (s) => { const here = flatNow(s); if (here) setFlatTick(t.id, !t.on(here.f), s); },
  })),
  // (D550, views-52) A solar system seen side by side: its sizes and moons, under the views.
  { id: 'solar-row', name: 'Side by side: sizes and moons…', visible: (s) => s.viewNow() === 'row', run: dialog('solar-row') },
  // (mapstudio-131) A solar system's distances, and (space-19) its chart: ways to see it, kept on this computer, no
  // steps of Undo, under its views.
  { id: 'view-solar-true', name: 'Distances true to scale', visible: (s) => solarOrbits(s), checked: (s) => s.seenSpace(space(s))?.scale === 'true', run: (s) => s.chooseSolarScale(s.spaceId, 'true') },
  { id: 'view-solar-compressed', name: 'Distances compressed', visible: (s) => solarOrbits(s), checked: (s) => s.seenSpace(space(s))?.scale !== 'true', run: (s) => s.chooseSolarScale(s.spaceId, 'compressed') },
  { id: 'view-solar-chart', name: 'As a flat chart', visible: (s) => solarOrbits(s), checked: (s) => !!s.seenSpace(space(s))?.look?.chart, run: (s) => s.setSpaceChart(s.spaceId, !s.seenSpace(space(s))?.look?.chart) },
  // (space-108) Not on a map of space: its borders, rivers and terrain do nothing there.
  { id: 'show', name: 'What the map shows…', visible: (s) => !isSpaceMap(space(s)), run: dialog('show') },
  // (shell-77, shell-78) How fast the map is drawn while working is about seeing: in View too (the same Settings window,
  // at its Drawing speed; Edit › Settings… stays).
  { id: 'drawing-speed', name: 'Drawing speed…', run: (s) => { s.set({ dialog: 'settings' }); setTimeout(() => document.querySelector('[data-testid="settings-speed"]')?.scrollIntoView({ block: 'start' }), 0); } },
  // (D530, mapstudio-93) The map's setup in the Map menu: its terrain's look, sea level, calendar, what it shows.
  // (dialogs-165) The sea level over time and the calendar, which only Properties' links opened before.
  // (dialogs-9, D552) What is shown opened at its terrain part.
  { id: 'terrain-look', name: 'Terrain look…', enabled: (s) => world(s) && !!space(s) && !!terrainSourceOf(space(s)), run: (s) => { s.showPart = 'terrain'; s.set({ dialog: 'show' }); } },
  { id: 'sea-level', name: 'Sea level over time…', enabled: (s) => world(s) && earth(s) && space(s)?.kind !== 'plane', run: dialog('sea-level') },
  // (D9008, border moves) The switches of how the map's borders move, in History's Properties: found by name in Find too.
  { id: 'border-moves', name: 'Border moves…', enabled: (s) => world(s) && hasBorderMoves(space(s)), why: (s) => (space(s) ? 'On globes and flat maps' : 'Open a map first'), run: () => openMapMoves() },
  { id: 'calendar', name: 'Calendar…', enabled: (s) => world(s) && !!space(s) && !isSpaceMap(space(s)), run: (s) => s.panelOrDialog('calendar', 'calendar') },
  // (D530, mapstudio-29, properties-57) The data's sources for every kind of map, the stars' database among them.
  { id: 'data-sources', name: 'Data sources and credits…', run: dialog('data-sources') },
  // (D358) The Earth's heights downloaded ahead: sharp at once, and offline. (planets-49) The Earth's guides and heights
  // only on maps of the Earth: on an invented planet they are left out, not greyed (and its states are never drawn).
  { id: 'prepare-heights', name: 'Prepare the Earth\'s heights…', visible: (s) => earth(s), enabled: (s) => earth(s), run: dialog('prepare-heights') },
  // (D549, shell-107) The same name as in Properties.
  { id: 'guide-countries', name: 'Guides: present-day borders', visible: (s) => earth(s), enabled: (s) => world(s) && earth(s), checked: (s) => s.referenceBorders, run: (s) => s.set({ referenceBorders: !s.referenceBorders }) },
  { id: 'guide-states', name: 'Guides: today\'s states and provinces', visible: (s) => earth(s), enabled: (s) => world(s) && earth(s), checked: (s) => s.guideStates, run: (s) => s.set({ guideStates: !s.guideStates }) },
  // (D670) The same as "Show the plan while working" in the notes' own menu.
  { id: 'guide-plan', name: 'Guides: the plan', enabled: world, checked: () => guiding(), run: () => guide() },
  { id: 'compare', name: 'Compare two dates', enabled: world, checked: (s) => s.compare.on, run: (s) => s.set({ compare: { ...s.compare, on: !s.compare.on, time: s.compare.on ? s.compare.time : defaultCompareTime(s) } }) },
  // (D682) What is looked at kept under a name; those kept stand under it (menuItems).
  { id: 'save-view', name: 'Save this view…', enabled: (s) => !!s.world?.get('map_space', s.spaceId), why: () => 'Open a map first', run: () => void saveViewAsked() },
  // Map
  { id: 'new-map', name: 'New map…', shortcut: 'Ctrl+Alt+M', run: (s) => s.openGallery() },
  // (shell-99) Back to the map viewed before (again: the one before that, back and forth).
  { id: 'last-map', name: 'Back to the last map', shortcut: 'Ctrl+M', enabled: (s) => world(s) && !!s.lastSpaceId && !!s.world?.get('map_space', s.lastSpaceId) && s.lastSpaceId !== s.spaceId, run: (s) => s.openMap(s.lastSpaceId) },
  // (D450, D451) The map open: the same as its right-click menu in the Maps list.
  { id: 'rename-map', name: 'Rename this map…', enabled: (s) => world(s) && !!s.world!.get('map_space', s.spaceId), run: (s) => void renameMapAsked(s.spaceId) },
  { id: 'copy-map', name: 'Copy this map', enabled: (s) => world(s) && !!s.world!.get('map_space', s.spaceId), run: (s) => copyMapNow(s.spaceId) },
  { id: 'link-map', name: 'Link this map to another…', enabled: (s) => world(s) && s.world!.all('map_space').length > 1, why: (s) => (s.world && s.world.all('map_space').length < 2 ? 'There is no other map in this project yet' : undefined), run: (s) => s.askLink({ mode: 'map', spaceId: s.spaceId }) },
  { id: 'delete-map', name: 'Delete this map', danger: true, enabled: (s) => world(s) && !!s.world!.get('map_space', s.spaceId), run: (s) => deleteMapNow(s.spaceId) },
  { id: 'new-layer', name: 'New layer…', enabled: world, run: dialog('new-layer') },
  // (flatcity-90) A flat map's library of kinds, stamps and templates: also here, not only in the Tools panel.
  { id: 'flat-library', name: 'Library of kinds and stamps…', enabled: (s) => world(s) && space(s)?.kind === 'plane' && !isSpaceMap(space(s)), run: dialog('flat-library') },
  { id: 'add-countries', name: 'Add today\'s countries…', enabled: (s) => world(s) && earth(s), run: dialog('add-countries') },
  { id: 'add-cities', name: 'Add today\'s cities…', enabled: (s) => world(s) && earth(s), run: dialog('add-cities') },
  { id: 'label-style', name: 'Names and labels…', enabled: world, run: dialog('label-style') },
  // (planets-28) A simulated planet's Planet Studio, from the Map menu on every page.
  { id: 'open-planet-studio', name: 'Open in the Planet Studio…', visible: (s) => !!simOf(space(s)), run: (s) => s.set({ dialog: 'planet-studio', studioSpaceId: s.spaceId }) },
  // (space-110) A map of space's own actions in the Map menu.
  { id: 'own-add-star', name: 'Add a star…', visible: (s) => !!ownHere(s), enabled: world, run: (s) => s.askBody({ spaceId: s.spaceId, kind: 'star' }) },
  { id: 'own-add-planet', name: 'Add a planet…', visible: (s) => !!ownHere(s), enabled: world, run: (s) => s.askBody({ spaceId: s.spaceId, kind: 'planet' }) },
  { id: 'own-add-moon', name: 'Add a moon…', visible: (s) => !!ownHere(s), enabled: (s) => world(s) && !!ownHere(s)?.bodies.some((b) => b.kind === 'planet'), run: (s) => s.askBody({ spaceId: s.spaceId, kind: 'moon' }) },
  // (D1202) A world's own look on the globe, found by the words of what is in it.
  { id: 'globe-look', name: 'Globe look: add rings, change a planet’s colours, clouds and air…', enabled: (s) => ['invented', 'system'].includes(globeScope(space(s)) ?? ''), why: () => 'Open the map of a planet or of a solar system of your own first', run: () => openGlobeLook() },
  // (Map Studio, D4034) The lights of a planet's cities, found by the words one would look for.
  { id: 'city-lights', name: 'City lights at night, on the globe…', visible: (s) => canLight(space(s)), enabled: (s) => canLight(space(s)), why: () => 'Open the map of a planet of your own first', run: () => openCityLights() },
  { id: 'space-look', name: 'How it looks…', visible: (s) => isSpaceMap(space(s)), run: (s) => s.set({ dialog: 'sky-look' }) },
  { id: 'galaxy-render', name: 'Photo-like picture…', visible: (s) => spaceSettingsOf(space(s))?.catalogue === 'galaxy', enabled: (s) => s.pageNow() === 'map' && !s.galaxyPicture() && !s.galaxyMap(), why: (s) => (s.galaxyMap() ? 'It is taken of the galaxy in 3D: choose View, 3D first' : undefined), run: () => window.dispatchEvent(new Event('mapmaker:render-panel')) },
  { id: 'statistics', name: 'Statistics…', enabled: (s) => world(s) && !!space(s) && space(s)!.kind !== 'plane' && !isSpaceMap(space(s)), run: (s) => s.panelOrDialog('statistics', 'statistics') },
  // History
  { id: 'new-event', name: 'New event…', shortcut: 'Ctrl+E', enabled: world, run: dialog('new-event') },
  { id: 'new-period', name: 'New period…', enabled: (s) => world(s) && !s.onStarMap, run: () => newPeriodHere() },
  // (input-22, D497) Stopping a recording has a key of its own (Esc rightly leaves a recording on).
  { id: 'stop-recording', name: 'Stop recording into the event', shortcut: 'Ctrl+Shift+E', enabled: (s) => world(s) && !!s.recordEventId, run: (s) => s.set({ recordEventId: null }) },
  { id: 'event-types', name: 'Event types…', enabled: world, run: (s) => s.panelOrDialog('types', 'event-types') },
  { id: 'branches', name: 'Branches (alternative timelines)…', enabled: world, run: (s) => s.panelOrDialog('branches', 'branches') },
  { id: 'play', name: 'Play or pause', shortcut: 'Space', keyedElsewhere: true, run: (s) => {
    if (world(s)) { const p = s.historyPlay; s.set({ historyPlay: { ...p, on: !p.on } }); if (p.on) s.setTime(s.time); } else if (s.shotId) s.set({ playing: !s.playing });
  } },
  // (session-19, D497) The cursor in the date box's year, ready for a new one: going to another year starts every dated change.
  { id: 'go-to-date', name: 'Go to a date', shortcut: 'Ctrl+G', enabled: world, run: () => typeTheYear() },
  { id: 'previous-change', name: 'Previous change', shortcut: ',', enabled: world, run: () => stepChange(-1) },
  { id: 'next-change', name: 'Next change', shortcut: '.', enabled: world, run: () => stepChange(1) },
  { id: 'health', name: 'History Health…', run: dialog('health') },
  // (D522, session-26) As 'Make a shot of it ↗' does for an event.
  { id: 'whole-history-shot', name: 'Make a shot of the whole history ↗', enabled: (s) => world(s) && s.changeTimes().some((t) => Number.isFinite(t.day)), run: (s) => s.shotOfWholeHistory(true) },
  // Shot (present-31, D527): the work of Presentation, with keys, as the other studios have menus for theirs.
  { id: 'shot-new', name: 'New shot', shortcut: 'Ctrl+Shift+N', enabled: presenting, run: () => { createShot(); } },
  { id: 'shot-whole', name: 'New shot of the whole history', enabled: (s) => presenting(s) && s.changeTimes().some((t) => Number.isFinite(t.day)), run: () => { wholeHistoryShot(); } },
  { id: 'shot-duplicate', name: 'Duplicate the shot', shortcut: 'Ctrl+Shift+D', enabled: shotOpen, run: (s) => duplicateShot(s.shotId!) },
  { id: 'shot-delete', name: 'Delete the shot', shortcut: 'Delete', keyedElsewhere: true, enabled: shotOpen, run: (s) => deleteShot(s.shotId!) },
  { id: 'shot-play', name: 'Play or pause the shot', shortcut: 'Space', keyedElsewhere: true, enabled: shotOpen, run: (s) => s.set({ playing: !s.playing, playAll: false }) },
  { id: 'shot-play-all', name: 'Play all the shots', enabled: (s) => presenting(s) && !!s.world?.all('sequence').length, run: (s) => { const first = shotsInOrder(s.world!)[0]?.id; if (first) chooseShot(first); s.set({ playAll: true, playing: true, shotFrame: 0 }); } },
  { id: 'shot-export', name: 'Export the shot…', shortcut: 'Ctrl+Shift+X', enabled: shotOpen, run: (s) => s.setPage('export') },
  { id: 'shot-frame', name: 'Save this frame as a picture…', enabled: shotOpen, run: (s) => {
    s.setPage('export');
    setTimeout(() => { const d = document.querySelector<HTMLDetailsElement>('[data-testid="frame-picture"]'); if (d) { d.open = true; d.scrollIntoView({ block: 'nearest' }); } }, 60);
  } },
  // Window
  // (present-86, D529) Alt+5 again, in Presentation: its next page, round and round (D10000: Alt+3, the Timeline and the story line).
  { id: 'home', name: 'Project home', shortcut: 'Alt+0', enabled: (s) => !!s.world?.rows('map_space').length, checked: (s) => atHome(s), run: (s) => s.openHome() },
  { id: 'read-story', name: 'Read the story so far', enabled: (s) => world(s) && s.world!.rows('event').some((e) => !isBaseEvent(e.id)), run: (s) => s.openHome('') },
  ...STUDIOS.map((st, i): Command => ({ id: `studio-${st.id}`, name: st.name, shortcut: `Alt+${i + 1}`, checked: (s) => !atHome(s) && s.studioNow() === st.id,
    run: (s) => { if (st.pages.length > 1 && s.studioNow() === st.id) s.setPage(st.pages[(st.pages.indexOf(s.pageNow()) + 1) % st.pages.length]); else s.setStudio(st.id); } })),
  ...PAGES.filter((p) => p.studio === 'present' || p.id === 'charts').map((p): Command => ({ id: `page-${p.id}`, name: p.name, indent: true, checked: (s) => !atHome(s) && s.pageNow() === p.id, run: (s) => s.setPage(p.id) })),
  ...PANEL_COMMANDS,
  // (D688) The Timeline's other arrangement, where the panels of the Table and the Outline were.
  { id: 'timeline-list', name: 'Timeline as a list', visible: (s) => s.pageNow() === 'timeline' && !s.onStarMap, checked: (s) => s.timelineAs === 'list' && panelSeen('timeline'),
    run: (s) => { const list = !(s.timelineAs === 'list' && panelSeen('timeline')); s.openPanel('timeline'); s.set({ timelineAs: list ? 'list' : 'story' }); } },
  // (timeline-93) The Timeline page's small map folded down to its tab, or open again (as its tab's ▾ and a click on it).
  // (D691) Beside a chart a panel of its own, there when it is asked for.
  { id: 'small-map', name: 'Small map', visible: (s) => s.atEvents(), checked: (s) => (s.pageNow() === 'charts' ? s.panelOpen(VIEWER) : !s.groupShut(holderOf(s.dockNow(), VIEWER)?.panels[0] ?? VIEWER)),
    // (D685: in the timeline's corner; a map panel left where one arranged it.)
    run: (s) => { if (s.pageNow() === 'charts') { if (s.panelOpen(VIEWER)) s.closePanel(VIEWER); else s.openPanel(VIEWER); return; } const first = holderOf(s.dockNow(), VIEWER)?.panels[0] ?? VIEWER; s.shutGroup(first, !s.groupShut(first)); } },
  // (D501, shell-8) Every panel and bar out of sight but the map (in Presentation, the shot's preview), and back.
  // (D666) Shift with the key that turns to Plan, on either side.
  { id: 'map-alone', name: 'Show the map alone', nameNow: (s) => (s.pageNow() === 'charts' ? 'Show the story line alone' : 'Show the map alone'), shortcut: 'Shift+\\', keyedElsewhere: true, checked: (s) => (planning() ? sidesNow().alone : s.bare), run: (s) => (planning() ? planAlone() : s.toggleBare()) },
  // (D662, D666) The window's other side: notes and a map to draw on, where nothing changes the project.
  { id: 'plan', name: 'Plan', shortcut: '\\', keyedElsewhere: true, checked: () => planning(), run: () => turn() },
  // (shell-53) Each side column of panels hidden or shown by itself (folded to its thin strip, as its ‹ › does).
  { id: 'fold-left', name: 'Hide or show the left panels', shortcut: 'Ctrl+[', enabled: () => !!sideColumn('left'), checked: () => !!sideColumn('left')?.folded, run: (s) => { const c = sideColumn('left'); if (c) s.foldColumn(c.id, !c.folded); } },
  { id: 'fold-right', name: 'Hide or show the right panels', shortcut: 'Ctrl+]', enabled: () => !!sideColumn('right'), checked: () => !!sideColumn('right')?.folded, run: (s) => { const c = sideColumn('right'); if (c) s.foldColumn(c.id, !c.folded); } },
  { id: 'save-workspace', name: 'Keep this panel layout', run: (s) => s.saveWorkspace() },
  // (shell-63) Named arrangements of the page's panels, each switched to with one click (listed under this line).
  { id: 'arrangement-keep', name: 'Keep this arrangement as…', run: () => void keepArrangementAsked() },
  { id: 'reset-workspace', name: 'Back to my kept layout', run: (s) => s.resetWorkspace() },
  { id: 'original-layout', name: 'Back to the first layout (forgets the kept one)', run: (s) => s.resetWorkspace(true) },
  // (D503, comfort-2) The interface size; the keys are heard first of all, in keys.ts (in a browser, its own zoom).
  { id: 'ui-larger', name: 'Larger interface', shortcut: 'Ctrl++', keyedElsewhere: true, enabled: () => canSize(), run: () => setUiSize(stepSize(uiSizeNow(), 1, offeredSizes())) },
  { id: 'ui-smaller', name: 'Smaller interface', shortcut: 'Ctrl+-', keyedElsewhere: true, enabled: () => canSize(), run: () => setUiSize(stepSize(uiSizeNow(), -1, offeredSizes())) },
  { id: 'ui-normal', name: 'Interface at normal size', shortcut: 'Ctrl+0', keyedElsewhere: true, enabled: () => canSize(), run: () => setUiSize(1) },
  // Help
  // (dialogs-160) The '…' of a line that opens a window.
  { id: 'getting-started', name: 'Getting started…', run: dialog('getting-started') },
  // (dialogs-110, D552) '?' opens the list on every screen (the star map's in App.tsx).
  { id: 'shortcuts', name: 'Keyboard shortcuts…', shortcut: '?', run: dialog('shortcuts') },
  // (D500) Every long help shown in full again, or all folded to their small ? (as in Settings).
  { id: 'help-texts', name: 'Show help texts', checked: () => helpTextsOn(), run: (s) => { setHelpTexts(!helpTextsOn()); s.set({}); } },
  // (D272) The Planet Studio's overhaul, step 9: what this computer can do for a planet's detailed map.
  { id: 'detail-test', name: 'Troubleshooting: test this computer for detailed planet maps…', run: dialog('detail-test') },
  // (start-41) The version, from the projects window's title.
  { id: 'about', name: 'About Map Maker…', run: (s) => s.toast(`Map Maker, version ${s.appVersion || 'unknown'}.`) },
];

/** (D909) Whether the map viewed is a galaxy map drawn in 3D (its posters come through the final path). */
function galaxyPosters(s: AppStore): boolean { return spaceSettingsOf(space(s))?.catalogue === 'galaxy' && !!galaxyVolume(); }

const BY_ID = new Map(COMMANDS.map((c) => [c.id, c]));
export const command = (id: string): Command => { const c = BY_ID.get(id); if (!c) throw new Error(`No command ${id}`); return c; };

/** The menus: ids of commands, '-' a line between them. */
export const MENUS: Array<{ id: string; name: string; items: string[]; when?: (s: AppStore) => boolean }> = [
  // (D551, views-75) The Earth's heights fetched ahead: a download, so in File.
  { id: 'file', name: 'File', items: ['new-project', 'projects', 'close-project', 'save-now', 'versions', 'save-version', 'diary', '-', 'online-now', 'online-auto', 'online', '-', 'import', 'export', 'flat-linked', 'show-exports', '-', 'prepare-heights'] },
  { id: 'edit', name: 'Edit', items: ['undo', 'redo', 'versions-back', '-', 'delete', 'story-duplicate', 'story-front', 'story-back', 'story-lock', 'merge', '-', 'design', '-', 'settings'] },
  { id: 'view', name: 'View', items: [...VIEW_NAMES.map(([id]) => `view-${id}`), 'view-solar-true', 'view-solar-compressed', 'view-solar-chart', ...FLAT_TICKS.map((t) => `flat-${t.id}`), 'solar-row', '-', 'save-view', 'saved-views', '-', 'show', 'drawing-speed', 'compare', '-', 'guide-countries', 'guide-states', 'guide-plan'] },
  // (shell-76) Delete this map at the foot, set apart, in red.
  { id: 'map', name: 'Map', items: ['new-map', 'last-map', 'rename-map', 'copy-map', 'link-map', '-', 'terrain-look', 'sea-level', 'border-moves', 'calendar', 'show', 'city-lights', '-', 'open-planet-studio', 'own-add-star', 'own-add-planet', 'own-add-moon', 'space-look', 'galaxy-render', '-', 'new-layer', 'flat-library', '-', 'statistics', '-', 'delete-map'] },
  // (shell-82) 'Events', not to be confused with the History studio. (D537) Today's countries and cities are made in History.
  { id: 'history', name: 'Events', items: ['new-event', 'new-period', 'stop-recording', 'event-types', 'branches', '-', 'add-countries', 'add-cities', 'label-style', '-', 'play', 'go-to-date', 'previous-change', 'next-change', '-', 'whole-history-shot', 'health'] },
  { id: 'shot', name: 'Shot', when: (s) => s.mode === 'present', items: ['shot-new', 'shot-whole', 'shot-duplicate', 'shot-delete', '-', 'shot-play', 'shot-play-all', '-', 'shot-export', 'shot-frame'] },
  // (shell-70, shell-71) Small headings; Presentation once, its pages under it.
  { id: 'window', name: 'Window', items: ['plan', '#Studios', 'home', ...STUDIOS.flatMap((st) => [`studio-${st.id}`, ...(st.id === 'present' ? st.pages : st.pages.slice(1)).map((p) => `page-${p}`)]), '#Panels', 'small-map', 'timeline-list', ...PANEL_COMMANDS.map((c) => c.id), '#Layout', 'map-alone', 'fold-left', 'fold-right', '-', 'ui-larger', 'ui-smaller', 'ui-normal', '-', 'save-workspace', 'reset-workspace', 'original-layout', 'arrangement-keep', 'arrangements'] },
  { id: 'help', name: 'Help', items: ['getting-started', 'help-texts', 'shortcuts', '-', 'data-sources', '-', 'detail-test' /* (dialogs-111, D556) apart, as troubleshooting */, '-', 'about'] },
];

/**
 * (D609, words-153) The star map's screen has its menus where the main screen has its own, at the left: the lines of
 * the main menus that work there (the project, versions, settings, History Health, help), the same commands.
 */
export const STAR_MENUS: typeof MENUS = [
  { id: 'star-file', name: 'File', items: ['new-project', 'projects', 'close-project', 'save-now', '-', 'versions', 'save-version', 'diary', '-', 'online-now', 'online-auto', 'online', '-', 'settings'] },
  { id: 'star-view', name: 'View', items: ['home', '-', 'save-view', 'saved-views'] },
  { id: 'star-history', name: 'Events', items: ['health'] },
  { id: 'star-help', name: 'Help', items: ['getting-started', 'help-texts', 'shortcuts', '-', 'data-sources', '-', 'about'] },
];

/**
 * (D666) What the menus and the keys do in Plan: all that looks, goes somewhere or sets the window; nothing that changes
 * the project. (In Presentation a view is what the shots show, kept with the map.)
 */
const IN_PLAN = new Set(['plan', 'map-alone', 'new-project', 'projects', 'close-project', 'online-now', 'online-auto', 'online', 'show-exports', 'undo', 'redo', 'settings', 'drawing-speed', 'compare', 'guide-countries', 'guide-states', 'guide-plan',
  'last-map', 'play', 'go-to-date', 'previous-change', 'next-change', 'shot-play', 'shot-play-all', 'small-map', 'timeline-list', 'ui-larger', 'ui-smaller', 'ui-normal', 'getting-started', 'help-texts', 'shortcuts', 'data-sources', 'detail-test', 'about']);
// (A window left open in Work keeps its place: none is opened over it.)
const WINDOWS = new Set(['new-project', 'projects', 'online', 'settings', 'drawing-speed', 'getting-started', 'shortcuts', 'data-sources', 'detail-test']);
const inPlan = (id: string, s: AppStore): boolean => WINDOWS.has(id) && workWindow() ? false : IN_PLAN.has(id) || /^(studio|page)-/.test(id) || (s.mode !== 'present' && /^view-/.test(id)) || FLAT_TICKS.some((t) => `flat-${t.id}` === id);

/** (D683) The project's home (not seen in Plan): what works there and leaves it open, and what has nothing chosen to act on there. All else goes to the room under it first. */
const AT_HOME = new Set(['new-project', 'projects', 'save-now', 'close-project', 'versions', 'diary', 'online-now', 'online-auto', 'online', 'save-version', 'data-export', 'show-exports', 'undo', 'redo', 'versions-back', 'settings', 'drawing-speed', 'save-view',
  'new-map', 'event-types', 'branches', 'calendar', 'new-event', 'stop-recording', 'health', 'find', 'home', 'read-story', 'plan', 'ui-larger', 'ui-smaller', 'ui-normal', 'getting-started', 'shortcuts', 'help-texts', 'data-sources', 'detail-test', 'about']);
const NOT_AT_HOME = new Set(['delete', 'merge', 'design', 'copy-look', 'paste-look', 'story-duplicate', 'story-front', 'story-back', 'story-lock', 'shot-duplicate', 'shot-delete']);
export const atHome = (s: AppStore = store): boolean => !!s.home && !planning();
/** A command run from a menu or a list of commands. */
export function runCommand(c: Command, s: AppStore = store): void {
  if (atHome(s) && (!AT_HOME.has(c.id) || (c.id === 'new-event' && s.mode === 'present'))) {
    s.set({ home: null });
    // (What Presentation, the room under it, does not do is done in History.)
    if (s.mode === 'present' && !canRun(c, s)) s.setPage('history');
    if (!canRun(c, s)) return;
  }
  c.run(s);
}

export const canRun = (c: Command, s: AppStore = store): boolean => (!planning() || inPlan(c.id, s)) && !(atHome(s) && NOT_AT_HOME.has(c.id)) && (!c.enabled || c.enabled(s));

/**
 * (shell-33, flatcity-46, D553) Why a menu line is greyed, said under it. Lines that cannot work on the map viewed stay
 * in the menus, greyed (so the menus keep their shape, D499), and say where they work.
 */
export function whyNot(id: string, s: AppStore = store): string | undefined {
  if (!world(s)) return 'Open a project first';
  const sp = space(s);
  const kind = !sp ? 'none' : isSpaceMap(sp) ? 'space' : sp.kind === 'plane' ? 'flat' : 'planet';
  const onlyEarth = 'Only on the Earth\'s maps';
  switch (id) {
    case 'add-countries': case 'add-cities': case 'prepare-heights': case 'guide-countries': return onlyEarth;
    case 'guide-states': return kind === 'planet' ? onlyEarth : 'Only on planet maps';
    case 'statistics': return 'Only on planet maps';
    case 'import': case 'import-borders': return kind === 'space' ? 'Not on space maps' : s.mode === 'present' ? 'Not in Presentation' : 'Open a map first';
    case 'export': return 'Open a map first';
    case 'export-poster': return kind !== 'space' ? 'Open a map first' : spaceSettingsOf(sp)?.catalogue === 'galaxy' ? 'Needs the galaxy drawn in 3D' : 'On space maps, only galaxy maps';
    case 'flat-send': case 'flat-bring': case 'flat-library': return 'Only on flat and city maps';
    case 'link-map': return 'Make a second map first';
    case 'delete': return 'Choose something first';
    case 'merge': return 'Choose two countries or more first';
    case 'design': return 'Choose something first';
    case 'stop-recording': return 'Nothing is being recorded';
    case 'undo': return 'Nothing to undo';
    case 'redo': return 'Nothing to redo';
    case 'whole-history-shot': return 'No changes in history yet';
    case 'rename-map': case 'copy-map': case 'delete-map': return 'Open a map first';
    case 'ui-larger': case 'ui-smaller': case 'ui-normal': return 'Not offered here';
  }
  return undefined;
}

/** (D682) Which saved view, then what is done to it, under the star map's View menu. */
function changeViews(): void {
  const r = document.querySelector('[data-testid="menu-star-view"]')?.getBoundingClientRect(), at = { clientX: r?.left ?? 0, clientY: (r?.bottom ?? 0) + 2, preventDefault: () => {} };
  setTimeout(() => openMenu(at, savedViews(store.world!).map((v) => ({ label: v.name, note: viewDate(v), run: () => openHere(() => viewItems(v.id), v.name) })), 'Saved views'), 0);
}

/** A menu's items as they stand now (those not in it now left out, and no line where nothing is either side of it). */
export function menuItems(menu: string, s: AppStore = store): MenuItem[] {
  const out: MenuItem[] = [];
  let grey = false;
  // (shell-67) The views in the order the View button lists them for the map open (a solar system: Orbits, Side by
  // side, Globe), the rest after.
  let items = (MENUS.find((m) => m.id === menu) ?? STAR_MENUS.find((m) => m.id === menu))!.items;
  if (menu === 'view') {
    const order = s.viewsNow().map((v) => `view-${v.id}`);
    const rank = (id: string) => { const i = order.indexOf(id); return i < 0 ? order.length + VIEW_NAMES.findIndex(([v]) => `view-${v}` === id) : i; };
    const views = items.filter((id) => id.startsWith('view-')).sort((x, y) => rank(x) - rank(y));
    let k = 0;
    items = items.map((id) => (id.startsWith('view-') ? views[k++] : id));
  }
  for (const id of items) {
    if (id === '-') { if (out.length && out[out.length - 1] !== 'divider') out.push('divider'); continue; }
    // (shell-71) A small heading (a line before it where something is above; dropped if nothing follows it).
    if (id.startsWith('#')) { const last = out[out.length - 1]; if (last && typeof last === 'object' && 'heading' in last) out.pop(); else if (last === 'divider') out.pop(); out.push({ heading: id.slice(1) }); continue; }
    // (shell-63) The page's named arrangements, each a line of its own.
    if (id === 'arrangements') { for (const a of arrangementsOf(s.pageNow())) out.push({ label: a.name, indent: true, run: () => applyArrangement(a.name), testId: `arrangement-${a.name}` }); continue; }
    // (D682) The views saved last, each a line of its own; the rest a click on.
    if (id === 'saved-views') {
      const kept = s.world ? savedViews(s.world) : [];
      for (const v of kept.slice(0, 6)) out.push({ label: v.name, note: viewDate(v), indent: true, run: () => openView(v.id), testId: `saved-view-${v.name}` });
      // (A star map's screen has no Maps list to do it in.)
      if (kept.length && s.onStarMap && !planning()) out.push({ label: 'Rename or delete one…', indent: true, testId: 'saved-views-change', run: changeViews });
      else if (kept.length > 6 && !planning()) out.push({ label: `All ${kept.length} saved views…`, indent: true, run: () => showViews(), testId: 'saved-views-all' });
      continue;
    }
    const c = command(id);
    if (c.visible && !c.visible(s)) continue;
    // (present-71, D528) In Presentation the Map and History menus leave out what cannot be used there.
    if (s.mode === 'present' && (menu === 'map' || menu === 'history') && !canRun(c, s)) continue;
    const disabled = !canRun(c, s), work = disabled && planning() && !inPlan(id, s);
    if (work) grey = true;
    out.push({ label: c.nameNow?.(s) ?? c.name, run: () => runCommand(c), testId: `command-${c.id}`, shortcut: c.keyNow?.(s) ?? c.shortcut, disabled, checked: c.checked?.(s), why: disabled && !work ? c.why?.(s) ?? whyNot(c.id, s) : undefined, danger: c.danger, indent: c.indent, note: c.checked?.(s) ? c.note?.(s) : undefined });
  }
  while (out.length && (out[out.length - 1] === 'divider' || 'heading' in (out[out.length - 1] as object))) out.pop();
  // (D666) Said once for all the lines that are Work's.
  if (grey) out.unshift({ heading: 'Grey: in Work only (\\)' });
  return out;
}

/** The command a key press asks for, if it can be used now. */
export function commandForKey(e: KeyLike, s: AppStore = store): Command | null {
  // (Ctrl+Shift+Z is redo too.)
  if (matches(e, 'Ctrl+Shift+Z')) return canRun(command('redo'), s) ? command('redo') : null;
  // (D683) On the project's home a key does nothing in the room under it, unseen.
  // (D685: and one that is not of this page leaves its letter to those that are: F was the Looks page's on the Timeline.)
  for (const c of COMMANDS) if (c.shortcut && !c.keyedElsewhere && (!c.visible || c.visible(s)) && matches(e, c.shortcut)) return canRun(c, s) && (!atHome(s) || AT_HOME.has(c.id) || /^(studio|page)-/.test(c.id)) ? c : null;
  return null;
}

/** Shortcuts that are not commands of the menus, for the list of shortcuts. */
export const OTHER_SHORTCUTS: Array<[string, string]> = [
  ['1 2 3', 'The map\'s views, in the View button\'s order (Map, Terrain, Globe; Orbits, Side by side, Globe…)'],
  ['`', 'The next view of the map'],
  // (words-11, -12) As star maps have for powers.
  ['1 to 9, 0', 'With a border tool in History: Give to the countries chosen last (0: nobody), instead of the views'],
  ['I', 'With a border tool in History: Give to the country under the pointer'],
  ['← →', 'Previous / next day'],
  ['Ctrl+← →', 'Previous / next week (Shift: month; Shift+Alt: year)'],
  ['Page Up, Page Down', 'A year back or on'],
  ['Ctrl+F', 'Find anything (on the Timeline page: find an event)'],
  // (shell-113) Written nowhere before.
  ['Ctrl+K', 'Find anything, on every page (the Timeline page too)'],
  // (D681)
  ['F3, Shift+F3', 'With something chosen out of what Find found: the next of them, the one before'],
  ['Ctrl+A', 'Choose everything: the Timeline\'s events, a flat map\'s things, a map\'s countries, a star map\'s stars'],
  ['Enter', 'Finish drawing; in a window, press its blue button'],
  ['Esc', 'Back out one step: stop what plays, give up what is being drawn, let go of what is chosen, take Select in hand; close the window or menu that is open'],
  ['Backspace', 'Take back the last point of any shape being drawn; with Select, delete what is chosen'],
  ['Wheel', 'Zoom (with "I use a touchpad" in Settings: a two-finger swipe moves them)'],
  ['Pinch', 'Zoom the map, the Timeline, the chart or the strip of changes'],
  ['Space held, and drag', 'Move the map, the Timeline or the chart, whatever tool is in hand (a quick tap plays history)'],
  ['Double-click the timeline', 'The years or an event’s bar: fit the whole history; empty time in a track: a new event there'],
  // (input-18) The mouse's and the touchpad's ways, written nowhere else.
  ['Right- or middle-drag', 'Move the map, also with a drawing tool in hand'],
  ['Shift+drag', 'Choose with a box (with Select)'],
  ['Ctrl+click', 'Add to what is chosen, or take out of it'],
  ['Right-click the map', 'On a country: its menu; elsewhere: let go of what is chosen (a right-drag opens no menu)'],
  ['Alt+wheel', 'Turn a star map (with Shift: lay it back or stand it up)'],
  ['W A S D, R F', 'Fly the globe’s camera, with Shift faster (Space runs its clock)'],
  ['Drag on the globe', 'Go round what is selected; with nothing selected, turn the camera where it stands'],
  ['Right-drag, middle-drag on the globe', 'Move the camera aside, up and down; forward and back (Shift+drag: look around)'],
  ['Double-click on the globe', 'Select the world there and fly to it; on the one selected, closer to that place; on the empty sky, let go'],
  ['↑ ↓', 'After a click in a list: the row above, the row below; in an open menu: its entries (Enter picks)'],
  ['Menu key or Shift+F10', 'The right-click menu of the row chosen in a list'],
  // (shell-111) Floating a panel by dragging its tab.
  ['Ctrl+drag a panel\'s tab', 'Float the panel over the map'],
  // (shell-81) The menus from the keyboard.
  ['Alt+letter', 'Open a menu of the bar (Alt+F File, Alt+E Edit, Alt+V View…); the arrows move, Enter chooses'],
  ['Alt+← and Alt+→', 'Back through what you opened (things, rooms, maps, with their dates), and forward again; the mouse\'s Back and Forward buttons too'],
  // (citybuild-40) A flat or city map's own keys.
  ['I', 'Flat and city maps: pick up the kind of the thing under the pointer (its tool comes in hand)'],
  ['R, Shift+R', 'Flat and city maps: turn the stamp held'],
  ['Alt (held while drawing)', 'Flat and city maps: draw free of all help (guides, joining roads)'],
  ['Alt+click a corner', 'Flat and city maps, with Select: take that corner away'],
  ['Enter, Backspace, Esc', 'Flat and city maps, while drawing: finish, take back the last point, give up; with a maker: keep its try, or drop it'],
  ['Ctrl+C, Ctrl+V', 'Flat and city maps: copy what is chosen, and put copies beside it'],
  ['← → ↑ ↓ (something chosen)', 'Flat and city maps: nudge what is chosen a pixel (with Shift, ten)'],
  ['1 to 9', 'Flat and city maps: the tools by hand, Ground to Sheet'],
  ['Ctrl (held, in a drawing tool)', 'Flat and city maps: choose and move things as with Select; the tool stays in hand'],
  ['Click again on the same spot', 'Flat and city maps, with Select: the next thing under the pointer (the house, its lot, the land)'],
];
