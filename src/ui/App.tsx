import { removeItems } from './story-state.ts';
import { CalendarDialog } from './components/CalendarDialog.tsx';
import { StatisticsDialog } from './components/StatisticsDialog.tsx';
import { FlatSendDialog } from './components/FlatSend.tsx';
import { FlatLibraryDialog } from './components/FlatLibrary.tsx';
import { FlatLookDialog } from './components/FlatLooks.tsx';
import { BranchesDialog } from './components/Branches.tsx';
import { useEffect } from 'react';
import { StudioBar, StatusBar } from './shell/Shell.tsx';
import { DockArea } from './shell/Dock.tsx';
import { hasTools } from './shell/studios.ts';
import { arrowStep } from '../core-time/steps.ts';
import { calendarNow } from './calendar-now.ts';
import { useStore, store } from './store.ts';
import { TopBar, Toasts } from './shell/Bars.tsx';
import { ToolOptions } from './shell/Tools.tsx';
import { BuildBar, buildToolsLeft } from './components/FlatBuild.tsx';
import { drawingNow } from './panels/DrawingLooks.tsx';
import { QuickStart } from './panels/Properties.tsx';
import { ShortcutsDialog } from './shell/MenuBar.tsx';
import { DetailTestDialog } from './components/DetailTest.tsx';
import { PrepareHeightsDialog } from './components/PrepareHeights.tsx';
import { PosterDialog } from './components/PosterDialog.tsx';
import { commandForKey, penHasPoints } from './commands.ts';
import { toolForKey } from './tools.ts';
import { ShowDialog } from './components/ShowDialog.tsx';
import { SeaLevelDialog } from './components/SeaLevelDialog.tsx';
import { SkyLookDialog } from './components/SkyLook.tsx';
import { SolarRowDialog } from './components/SolarRow.tsx';
import { BorderShiftsDialog } from './components/BorderShifts.tsx';
import { EditPrompt, NewEventDialog, VersionsDialog, HealthDialog, DataSourcesDialog, OfflineNotice, AskDialog } from './components/Dialogs.tsx';
import { PlanetStudio } from './components/PlanetStudio.tsx';
import { GalaxyStudio } from './components/GalaxyStudio.tsx';
import { KeptNote } from './components/Kept.tsx';
import { LabelStyleDialog } from './components/LabelStyles.tsx';
import { AddCountriesDialog } from './components/AddCountries.tsx';
import { AddCitiesDialog } from './components/Cities.tsx';
import { ImportBordersDialog } from './components/ImportBorders.tsx';
import { SettingsDialog } from './components/Settings.tsx';
import { NewLayerDialog } from './components/Features.tsx';
import { DataExportDialog } from './components/Search.tsx';
import { EventTypesDialog } from './components/EventTypes.tsx';
import { MergeDialog } from './components/SplitMerge.tsx';
import { GiveRegionsDialog } from './components/Regions.tsx';
import { ZonesDialog } from './components/Reach.tsx';
import { ProjectsPage } from './components/ProjectsPage.tsx';
import { LinkDialog } from './components/Links.tsx';
import { OwnBodyDialog } from './components/OwnSystem.tsx';
import { ContextMenu, deleteEntitiesAsked, deleteEventsAsked, deleteChanges } from './components/ContextMenu.tsx';
import { HistoryPlayer } from './components/Timeline.tsx';
import { StarWorkspace, StarShotsScreen } from './star/StarWorkspace.tsx';
import { AddStarsDialog } from './star/StarDialogs.tsx';
import { ImportStarsDialog } from './star/ImportStars.tsx';
import { ReframeDialog } from './star/Reframe.tsx';
import { NetworkDialog } from './star/Routes.tsx';
import { ThemeGallery } from './star/Style.tsx';
import { NewMapDialog } from './components/MapGallery.tsx';

export function App() {
  const s = useStore();
  useEffect(() => {
    s.loadApp().catch((e: Error) => s.toast(`Cannot reach the Map Maker service: ${e.message}`, 'error'));
    const key = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      // A tick box just clicked keeps the keyboard, and has no use for Ctrl+Z itself: undo and the like still work there.
      const tick = tag === 'INPUT' && (e.target as HTMLInputElement).type === 'checkbox' && (e.ctrlKey || e.metaKey);
      if ((tag === 'INPUT' && !tick) || tag === 'TEXTAREA' || tag === 'SELECT') return;
      // (D440) The projects popup over the open project has the keys to itself: its Delete is a project's, not the
      // chosen country's behind it.
      if (store.dialog === 'projects') return;
      // (D482) A star map's screen has the keys of its own map view; only undo and redo are shared.
      if (store.onStarMap) {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); store.undo(); }
        if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) { e.preventDefault(); store.redo(); }
        return;
      }
      // The commands' shortcuts (with the border pen, undo and redo act on the draft being drawn only, never on the project).
      if (!store.pending && !(e.target as HTMLElement)?.isContentEditable) {
        const c = commandForKey(e);
        if (c) { e.preventDefault(); c.run(store); return; }
        // (D496) With the Border pen in hand Ctrl+Z only takes back points of its own drawing (the user's rule): with
        // none to take back it says so, and where the map's own Undo is, instead of seeming broken.
        if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z' && store.tool === 'pen' && store.mode === 'world' && !penHasPoints(store)) {
          e.preventDefault();
          store.toast('No border points to take back. Undo at the top undoes changes to the map.');
          return;
        }
        // A plain letter takes its tool in hand (while nothing is being drawn or asked, in a page that draws on the map).
        const page = store.pageNow();
        // (Not in the Globe view, D439: the letters there fly the camera, and drawing is for the flat views.)
        if (!store.globeShown() && (page === 'map' || page === 'history' || page === 'looks') && store.world && !store.dialog && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.length === 1) {
          const t = toolForKey(e.key, store.world, store.spaceId, page);
          if (t) { e.preventDefault(); store.set({ tool: t.id }); return; }
        }
      }
      // (On the globe, D444, the other keys are the globe's own: none reaches the map, its date or its lists.)
      if ((e.target as HTMLElement)?.closest?.('.globe-panel')) return;
      // Space: history plays or pauses (world-building), or the shot (presentation). (Not under the Globe view, D439:
      // each of history's dates would draw the map for the globe again; Space on the globe runs its own clock.)
      if (e.key === ' ' && !store.globeShown() && !e.ctrlKey && !e.metaKey && !e.altKey && !store.pending && !(e.target as HTMLElement)?.isContentEditable && tag !== 'BUTTON') {
        e.preventDefault();
        if (store.mode === 'world') { const p = store.historyPlay; store.set({ historyPlay: { ...p, on: !p.on } }); if (p.on) store.setTime(store.time); }
        else if (store.shotId) store.set({ playing: !store.playing });
      }
      // Left and right arrows step the date viewed: a day; Ctrl, a week; Ctrl+Shift, a month; Ctrl+Shift+Alt, a year.
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && store.mode === 'world' && !store.pending && !store.dialog && !(e.target as HTMLElement)?.isContentEditable) {
        const t = store.time;
        if (Number.isFinite(t.day)) {
          e.preventDefault();
          if (store.historyPlay.on) store.set({ historyPlay: { ...store.historyPlay, on: false } });
          store.setTime(arrowStep(t, e.key === 'ArrowRight' ? 1 : -1, e, calendarNow()));
        }
      }
      // Delete: everything chosen in the lists (the Border points tool uses Delete for points).
      if (e.key === 'Delete' && store.tool !== 'vertex' && store.mode !== 'present' && !store.pending) {
        // (In the Looks studio, a drawing chosen of the country designed is what goes, D251.)
        const dn = store.pageNow() === 'looks' ? drawingNow() : null;
        if (dn) { e.preventDefault(); store.removeDrawing(dn.owner, dn.drawing.id); return; }
        // (On the story line, D379: the thing placed that is chosen.)
        if (store.timelineView === 'story' && store.storyItem && !store.storyItem.startsWith('line:')) { e.preventDefault(); removeItems([store.storyItem]); return; }
        // (No question asked, D376: undo brings it back.)
        const ents = store.chosen('entity'), evs = store.chosen('event'), chs = store.chosen('change');
        if (ents.length) { e.preventDefault(); deleteEntitiesAsked(ents, false); } else if (evs.length) { e.preventDefault(); deleteEventsAsked(evs, false); } else if (chs.length) { e.preventDefault(); deleteChanges(chs); }
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  if (!s.world) return <><ProjectsPage /><AskDialog /><ContextMenu /><Toasts />{s.busy && <div className="busy">{s.busy}</div>}</>;
  const page = s.pageNow();
  // (D390) On a flat map the building tools and their choices are at the left: no bars for them along the top.
  const left = buildToolsLeft(s);

  // (D482) A star map has a screen of its own (the star-maps overhaul, D452 to D481): its modes Stars, Territory, Style
  // and Shots along the top; every other map has the studios.
  const star = s.onStarMap;
  return (
    <div className={star ? (s.mode === 'world' ? `app star-screen star-ws star-${s.starMode}` : 'app star-screen mode-present') : `app mode-${s.mode} page-${page}`}>
      {star ? (s.mode === 'world' ? <StarWorkspace /> : <StarShotsScreen />) : <>
        <TopBar />
        <StudioBar />
        {page === 'map' && !left && <BuildBar />}
        {hasTools(page) && (!left || s.recordEventId) && <ToolOptions />}
        <DockArea />
        <StatusBar />
        <HistoryPlayer />
      </>}
      <EditPrompt />
      <AskDialog />
      <ContextMenu />
      {s.dialog === 'projects' && <ProjectsPage over />}
      {s.dialog === 'planet-studio' && <PlanetStudio />}
      {s.dialog === 'galaxy-studio' && <GalaxyStudio />}
      <KeptNote />
      {s.dialog === 'new-event' && <NewEventDialog />}
      {s.dialog === 'new-layer' && <NewLayerDialog />}
      {s.dialog === 'data-export' && <DataExportDialog />}
      {s.dialog === 'event-types' && <EventTypesDialog />}
      {s.dialog === 'show' && <ShowDialog />}
      {s.dialog === 'sea-level' && <SeaLevelDialog />}
      {s.dialog === 'calendar' && <CalendarDialog />}
      {s.dialog === 'statistics' && <StatisticsDialog />}
      {s.dialog === 'flat-send' && <FlatSendDialog />}
      {s.dialog === 'flat-library' && <FlatLibraryDialog />}
      {s.dialog === 'flat-look' && <FlatLookDialog />}
      {s.dialog === 'branches' && <BranchesDialog />}
      {s.dialog === 'sky-look' && <SkyLookDialog />}
      {s.dialog === 'solar-row' && <SolarRowDialog />}
      {s.dialog === 'border-shifts' && <BorderShiftsDialog key={s.shiftsFor ?? ''} />}
      {s.dialog === 'merge' && <MergeDialog />}
      {s.dialog === 'give-regions' && <GiveRegionsDialog />}
      {s.dialog === 'zones' && <ZonesDialog />}
      {s.dialog === 'versions' && <VersionsDialog />}
      {s.dialog === 'health' && <HealthDialog />}
      {s.dialog === 'data-sources' && <DataSourcesDialog />}
      {s.dialog === 'settings' && <SettingsDialog />}
      {s.dialog === 'shortcuts' && <ShortcutsDialog />}
      {s.dialog === 'detail-test' && <DetailTestDialog />}
      {s.dialog === 'prepare-heights' && <PrepareHeightsDialog />}
      {s.dialog === 'poster' && <PosterDialog />}
      {s.dialog === 'getting-started' && <div className="modal-back" onClick={() => s.set({ dialog: null })}><div className="modal" role="dialog" aria-label="Getting started" data-testid="getting-started-dialog" onClick={(e) => e.stopPropagation()}><QuickStart /><div className="modal-actions"><button onClick={() => s.set({ dialog: null })}>Close</button></div></div></div>}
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
      <OfflineNotice />
      <Toasts />
      {s.busy && <div className="busy">{s.busy}</div>}
    </div>
  );
}
