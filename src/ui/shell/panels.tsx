// What each panel holds (S1, D234): the panels of the studios, by their ids (studios.ts lists them). Each is drawn
// once, wherever its tab is docked (Dock.tsx moves it there without drawing it again).
import { useStore, store } from '../store.ts';
import { isSpaceMap } from '../../world-model/world-settings.ts';
import { MapView } from '../components/MapView.tsx';
import { SpaceView } from '../components/SpaceView.tsx';
import { ChartPanel } from '../charts/ChartHead.tsx';
import { ChartList } from '../charts/ChartList.tsx';
import { Timeline } from '../components/Timeline.tsx';
import { StoryDesignPanel } from '../panels/StoryDesign.tsx';
import { ShotEditor, ShotTimeline } from '../components/Presentation.tsx';
import { ShotsPanel } from '../panels/Shots.tsx';
import { ListPanel, type ListKind } from '../panels/Lists.tsx';
import { Inspector } from '../panels/Properties.tsx';
import { ToolStrip } from './Tools.tsx';
import { DateBar } from './Bars.tsx';
import { MapGallery } from '../components/MapGallery.tsx';
import { LooksPanel } from '../panels/Looks.tsx';
import { EffectsPanel } from '../panels/Effects.tsx';
import { StoryPanel } from '../panels/Story.tsx';
import { NotesList } from '../panels/NotesList.tsx';
import { TypesPanel, BranchesPanel, StatisticsPanel } from '../panels/TimelinePanels.tsx';
import { CalendarPanel } from '../components/CalendarDialog.tsx';
import { LookPartsPanel } from '../panels/LookParts.tsx';
import { LooksLibrary } from '../panels/LooksLibrary.tsx';
import { StageBar } from '../components/StageBar.tsx';
import { ChangeStage, ChangeOnMap } from '../components/SampleStage.tsx';
import { StrikeStage, StrikeOnMap } from '../components/StrikeStage.tsx';
import { strikeSubject } from '../strike-stage.ts';
import { changeSubject, stageShown } from '../change-stage.ts';
import { TimeBar } from '../components/TimeBar.tsx';
import { GlobePanel } from '../components/Globe.tsx';
import { ofEvents, presents } from './studios.ts';
import { VIEWER, type PanelId } from './dock.ts';
import { panelInfo } from './studios.ts';
import { lookOpen, wearerIds } from '../look-hand.ts';
import { LookPicture } from '../components/LookPicture.tsx';
import type { LookedKind } from '../../domain/part-looks.ts';

function Viewer() {
  const s = useStore();
  const sp = s.world!.get('map_space', s.spaceId);
  if (!sp) return <div className="viewer-panel"><NoMap /></div>;
  // (D439) The Globe view: the globe in the map's place, with its own options.
  if (s.globeShown()) return <div className="viewer-panel"><GlobePanel /></div>;
  // (Effects let go over the map go to the country there, D238; space maps take none.)
  // (In the Looks studio, the map is the stage, D249: over it, the thing designed, alone or on the map, far, middle, near.)
  return <div className="viewer-panel" data-drop={isSpaceMap(sp) ? undefined : 'map'}>{s.pageNow() === 'looks' && !isSpaceMap(sp) && <StageBar />}{isSpaceMap(sp) ? <SpaceView /> : <MapView />}{/* (D7006) A look nothing wears, alone: a picture of it. */}{s.stageAlone && lookOpen(s) && !wearerIds(s.world!, lookOpen(s)!.id).size && <div className="look-alone" data-testid="look-alone"><span className="part-pic" aria-hidden="true"><LookPicture kind={lookOpen(s)!.kind as LookedKind} look={lookOpen(s)!.value} /></span></div>}{/* (D7003) Border changes alone on the stage, or a real one played on the map. */}{strikeSubject(s) ? (s.changeOnMap ? <StrikeOnMap /> : <StrikeStage />) : stageShown(s) ? <ChangeStage /> : s.changeOnMap && changeSubject(s) ? <ChangeOnMap /> : null}</div>;
}

/** A project with no map yet (D235): its first is chosen in Map Studio's gallery. */
function NoMap() {
  const s = useStore();
  const studio = s.pageNow() === 'map';
  return (
    <div className="viewer-empty" data-testid="viewer-empty">
      <h3>This project has no map yet</h3>
      <button className="primary" onClick={() => s.openGallery()} data-testid="viewer-empty-gallery">{studio ? 'New map…' : 'Choose a map in Map Studio'}</button>
    </div>
  );
}

const LISTS: ListKind[] = ['cast', 'maps', 'layers', 'countries', 'places', 'areas'];

/** A panel's contents. */
export function PanelContent({ id }: { id: PanelId }) {
  if (id === VIEWER) return <Viewer />;
  if ((LISTS as string[]).includes(id)) return <ListPanel list={id as ListKind} />;
  switch (id) {
    case 'tools': return <ToolStrip />;
    case 'gallery': return <MapGallery />;
    case 'looks': return <LooksPanel />;
    case 'effects': return <EffectsPanel />;
    case 'properties': return <Inspector />;
    case 'timeline': return <Timeline head={<DateBar />} />;
    case 'story-line': return <ChartPanel />;
    case 'timebar': return <TimeBar />;
    case 'shots': return <ShotsPanel />;
    case 'shot': return <ShotEditor />;
    case 'export': return <ShotEditor only="export" />;
    case 'shot-timeline': return <ShotTimeline />;
    // (D10000) On the Timeline page the story lines kept stand under it.
    case 'story': return store.studioNow() === 'timeline' && !store.onStarMap ? <><StoryPanel /><ChartList /></> : <StoryPanel />;
    case 'notes': return <NotesList />;
    case 'types': return <TypesPanel />;
    case 'branches': return <BranchesPanel />;
    case 'statistics': return <StatisticsPanel />;
    case 'calendar': return <CalendarPanel />;
    case 'library': return <LooksLibrary />;
    case 'parts': return <LookPartsPanel />;
    case 'story-design': return <StoryDesignPanel />;
  }
  return null;
}

/** The name on a panel's tab (the viewer is the map, or in Presentation the shot's preview). */
export function panelTitle(id: PanelId, page: Parameters<typeof presents>[0]): string {
  // (D524, timeline-92) On the Timeline page too the small map is a preview.
  // (D551, views-41) On the Timeline page, and beside a chart, it bears the map's name ("Earth").
  if (id === VIEWER) return presents(page) ? 'Preview' : ofEvents(page) ? store.world?.get('map_space', store.spaceId)?.name ?? 'Preview' : 'Map';
  // (D530) On a flat or city map the Countries panel holds its districts and owners.
  if (id === 'countries' && store.world?.get('map_space', store.spaceId)?.kind === 'plane') return 'Districts';
  return panelInfo(id)?.title ?? id;
}
