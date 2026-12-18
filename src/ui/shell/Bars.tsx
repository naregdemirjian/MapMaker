// The bars across the top (D196, D197, D203): the menu bar with the project's name, the map and branch chooser, and the
// date viewed with its playing and comparing; the messages that come and go at the bottom (tidy stage, D213).
import { useStore, useLive } from '../store.ts';
import { compare, gregorian, toApproxYear, PRESENT_YEAR, type Calendar, type Instant } from '../../core-time/index.ts';
import { calendarNow } from '../calendar-now.ts';
import { isSpaceMap, isGeologicalMap } from '../../world-model/world-settings.ts';
import { stepChange } from '../components/Timeline.tsx';
import { BranchSwitcher } from '../components/Branches.tsx';
import { MenuBar } from './MenuBar.tsx';
import { command } from '../commands.ts';
import { MapCrumb } from '../components/Links.tsx';
import { DateField, yearSizer } from '../inputs.tsx';

/** The date being viewed (follows the timeline as it is scrubbed). */
function CurrentDate() {
  const s = useLive();
  // (planets-24) A planet's deep time (a simulated planet, the Earth through time) says 'Today' at its present, as its
  // map does, and how long ago before it, never '1 January 2000'.
  if (isGeologicalMap(s.world?.get('map_space', s.spaceId))) return <DateField value={s.time} onChange={(t) => t && s.setTime(t)} testId="current-date" live cal={DEEP_CAL} />;
  return <DateField value={s.time} onChange={(t) => t && s.setTime(t)} testId="current-date" live steady={{ yearSizer: yearSizer(s.timeline.start, s.timeline.end, calendarNow()), dayOnly: s.historyPlay.on }} />;
}

/** The Gregorian calendar as deep time reads it: its present (the start of 2000) is 'Today'. */
const DEEP_CAL: Calendar = Object.assign(Object.create(gregorian) as Calendar, {
  format(t: Instant, unit: Parameters<Calendar['format']>[1]) { return toApproxYear(t) > PRESENT_YEAR - 1 ? 'Today' : gregorian.format(t, unit); },
  parse(text: string) { return /^\s*(today|now)\s*$/i.test(text) ? { instant: gregorian.fromCivil({ year: PRESENT_YEAR }), precision: 'year' as const } : gregorian.parse(text); },
});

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

/** Which map is viewed, and which timeline of it (in the studios bar, D203, D234). */
export function MapChooser() {
  const s = useStore();
  const w = s.world!;
  const spaces = w.all('map_space').sort((a, b) => a.sort_order - b.sort_order);
  const switchSpace = (id: string) => s.openMap(id);
  // (No map yet, D235: nothing to choose; the first is made in Map Studio.)
  if (!spaces.length) return null;
  return (
    <span className="map-chooser">
      <select value={s.spaceId} onChange={(e) => switchSpace(e.target.value)} title="Which map you are looking at" data-testid="map-select">
        {spaces.map((sp) => <option key={sp.id} value={sp.id}>{sp.name}</option>)}
      </select>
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
      <div className="brand">Map Maker</div>
      <MenuBar />
      <div className="spacer" />
      <div className="project-name" title={s.projectDir}>{s.projectId}</div>
    </header>
  );
}

