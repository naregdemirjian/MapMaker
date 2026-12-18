// The bars across the top (D196, D197, D203): the menu bar with the project's name, the map and branch chooser, and the
// date viewed with its playing and comparing; the messages that come and go at the bottom (tidy stage, D213).
import { useStore, useLive } from '../store.ts';
import { compare } from '../../core-time/index.ts';
import { calendarNow } from '../calendar-now.ts';
import { isSpaceMap } from '../../world-model/world-settings.ts';
import { isStarMap } from '../../world-model/star-map.ts';
import type { MapSpaceRow as MapSpace } from '../../world-model/schema.ts';
import { stepChange } from '../components/Timeline.tsx';
import { BranchSwitcher } from '../components/Branches.tsx';
import { MenuBar } from './MenuBar.tsx';
import { command } from '../commands.ts';
import { MapCrumb } from '../components/Links.tsx';
import { DateField, yearSizer } from '../inputs.tsx';

/** The date being viewed (follows the timeline as it is scrubbed). */
function CurrentDate() {
  const s = useLive();
  return <DateField value={s.time} onChange={(t) => t && s.setTime(t)} testId="current-date" live steady={{ yearSizer: yearSizer(s.timeline.start, s.timeline.end, calendarNow()), dayOnly: s.historyPlay.on }} />;
}

/** The date viewed, with the steps to the changes before and after it, and comparing two dates: in the timeline's head (D201). */
export function DateBar() {
  const s = useStore();
  return (
    <div className="datebar">
          <button onClick={() => stepChange(-1)} title={s.pageNow() === 'timeline' ? 'To the event before' : 'Previous change'}>◀</button>
          <CurrentDate />
          <button onClick={() => stepChange(1)} title={s.pageNow() === 'timeline' ? 'To the next event' : 'Next change'}>▶</button>
          {/* (D520, timeline-37) Not on the Timeline page: there it split the small map in two, its bar squeezed inside. */}
          {(s.pageNow() !== 'timeline' || s.compare.on) && <button className={s.compare.on ? 'on' : ''} onClick={() => command('compare').run(s)}
            title="Compare two dates: the date viewed on the left of a line across the map, another date on the right (drag the line)" data-testid="compare-toggle">Compare</button>}

        </div>
  );
}

/** (shell-97) A small sign of a map's kind, with its words on hover. */
export function mapSign(sp: Pick<MapSpace, 'kind' | 'unit'>): { sign: string; words: string } {
  if (sp.kind === 'space') return { sign: '☉', words: 'A map of space' };
  if (isStarMap(sp)) return { sign: '✦', words: 'A star map' };
  if (sp.kind === 'plane') return { sign: '▭', words: 'A flat map' };
  return { sign: '◍', words: 'A map of a planet' };
}

/** Which map is viewed, and which timeline of it (in the studios bar, D203, D234). */
export function MapChooser() {
  const s = useStore();
  const w = s.world!;
  const spaces = w.all('map_space').sort((a, b) => a.sort_order - b.sort_order);
  const switchSpace = (id: string) => s.openMap(id);
  // (No map yet, D235: nothing to choose; the first is made in Map Studio.)
  if (!spaces.length) return null;
  const here = spaces.find((sp) => sp.id === s.spaceId);
  const sign = here && mapSign(here);
  return (
    <span className="map-chooser">
      {sign && <span className="map-sign" title={sign.words} data-testid="map-sign">{sign.sign}</span>}
      {/* (shell-98) One map: its name alone, no list of one; (shell-97) '+ New map…' at the foot of the list. */}
      {spaces.length === 1 ? <span className="map-only" title="The project's one map; File › New map… adds another" data-testid="map-only">{spaces[0].name}</span>
        : <select value={s.spaceId} onChange={(e) => (e.target.value === '+new' ? s.openGallery() : switchSpace(e.target.value))} title="Which map you are looking at" data-testid="map-select">
          {spaces.map((sp) => <option key={sp.id} value={sp.id}>{sp.name}</option>)}
          <option disabled>──────────</option>
          <option value="+new">+ New map…</option>
        </select>}
      <MapCrumb />
      {s.mode === 'world' && <BranchSwitcher />}
    </span>
  );
}

/** The bar along the top (D203): the name and the menus, thin, as in a video editor. */
export function TopBar() {
  const s = useStore();
  return (
    <header className="topbar">
      {/* (shell-83) No 'Map Maker' word: the project's name is at the right. */}
      <MenuBar />
      <div className="spacer" />
      {/* (shell-84, history-113) The whole name, using the bar's room (all of it on hover where cut); a click opens the projects. */}
      <button className="project-name" title={`${s.projectId}: open or start a project`} onClick={() => s.showProjects()} data-testid="topbar-project">{s.projectId}</button>
    </header>
  );
}

