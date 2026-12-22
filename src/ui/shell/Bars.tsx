// The bars across the top (D196, D197, D203): the menu bar with the project's name, the map and branch chooser, and the
// date viewed with its playing and comparing; the messages that come and go at the bottom (tidy stage, D213).
import { mapTree } from '../../domain/links.ts';
import { useStore, useLive } from '../store.ts';
import { compare, gregorian, toApproxYear, PRESENT_YEAR, type Calendar, type Instant } from '../../core-time/index.ts';
import { calendarNow } from '../calendar-now.ts';
import { isSpaceMap, isGeologicalMap } from '../../world-model/world-settings.ts';
import { isStarMap } from '../../world-model/star-map.ts';
import type { MapSpaceRow as MapSpace } from '../../world-model/schema.ts';
import { stepChange } from '../components/Timeline.tsx';
import { BranchSwitcher } from '../components/Branches.tsx';
import { MenuBar } from './MenuBar.tsx';
import { command } from '../commands.ts';
import { MapCrumb } from '../components/Links.tsx';
import { DateField, yearSizer } from '../inputs.tsx';
import { useEffect, useState } from 'react';
import { StudioBar } from './Shell.tsx';
import { Icon, type IconName } from '../components/Icon.tsx';
import { SideSwitch } from '../plan/PlanNotes.tsx';
import { OnlineCloud } from '../components/OnlineCloud.tsx';
import { planning, turn } from '../plan/turn.ts';

/**
 * (shell-19, D553) On a wide window (1,880 points or more: the user's 1,916) the studios' bar goes up into the empty
 * middle of the menu bar's row, so the two top rows become one; narrower, it keeps its row.
 */
export const ONE_ROW_W = 1880;
export function useOneRow(): boolean {
  const [w, setW] = useState(() => window.innerWidth);
  useEffect(() => { const f = () => setW(window.innerWidth); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  return w >= ONE_ROW_W;
}

/** The date being viewed (follows the timeline as it is scrubbed). */
export function CurrentDate() {
  const s = useLive();
  // (planets-24) A planet's deep time (a simulated planet, the Earth through time) says 'Today' at its present, as its
  // map does, and how long ago before it, never '1 January 2000'.
  if (isGeologicalMap(s.world?.get('map_space', s.spaceId))) return <DateField value={s.time} onChange={(t) => t && s.setTime(t)} testId="current-date" live cal={DEEP_CAL} />;
  // (D539, history-119) The steady cells (day, month and year each in a cell as wide as its widest) only while history
  // plays, where they keep the date from jumping; otherwise the date is written close together, as one date.
  return <DateField value={s.time} onChange={(t) => t && s.setTime(t)} testId="current-date" live steady={s.historyPlay.on ? { yearSizer: yearSizer(s.timeline.start, s.timeline.end, calendarNow()), dayOnly: true } : undefined} />;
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
          {/* (D539, history-25) |◀ and ▶|: steps to a change, not Play. */}
          <button className="step-change icon-only" onClick={() => stepChange(-1)} title={s.pageNow() === 'timeline' ? 'To the event before' : 'Previous change (,)'} data-testid="step-change-back"><Icon name="to-start" /></button>
          <CurrentDate />
          <button className="step-change icon-only" onClick={() => stepChange(1)} title={s.pageNow() === 'timeline' ? 'To the next event' : 'Next change (.)'} data-testid="step-change-on"><Icon name="to-end" /></button>
          {/* (D520, timeline-37) Not on the Timeline page: there it split the small map in two, its bar squeezed inside. */}
          {(s.pageNow() !== 'timeline' || s.compare.on) && <button className={s.compare.on ? 'on' : ''} onClick={() => command('compare').run(s)}
            title="Compare two dates, one each side of a line you drag" data-testid="compare-toggle">Compare</button>}

        </div>
  );
}

/** (shell-97) A small sign of a map's kind, with its words on hover. */
export function mapSign(sp: Pick<MapSpace, 'kind' | 'unit'>): { sign: IconName; words: string } {
  if (sp.kind === 'space') return { sign: 'sun', words: 'A map of space' };
  if (isStarMap(sp)) return { sign: 'stars', words: 'A star map' };
  if (sp.kind === 'plane') return { sign: 'sheet', words: 'A flat map' };
  return { sign: 'globe', words: 'A map of a planet' };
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
  // (scale-17) Long names cut with '…', the whole name on hover.
  return (
    <span className="map-chooser">
      {sign && <span className="map-sign" title={sign.words} data-testid="map-sign"><Icon name={sign.sign} size={14} /></span>}
      {/* (shell-98) One map: its name alone, no list of one; (shell-97) '+ New map…' at the foot of the list. (D551,
          views-101) Linked maps under their wider map, as in the Maps list. */}
      {spaces.length === 1 ? <span className="map-only" title={`${spaces[0].name}: the project's one map; File › New map… adds another`} data-testid="map-only">{spaces[0].name}</span>
        : <select value={s.spaceId} onChange={(e) => { if (e.target.value !== '+new') { switchSpace(e.target.value); return; } if (planning()) turn(false); s.openGallery(); }} title={`${here?.name ?? ''}: the map you are looking at`} data-testid="map-select">
          {mapTree(w).map(({ space: sp, depth }) => <option key={sp.id} value={sp.id}>{depth ? `${'\u00a0\u00a0'.repeat(depth)}└ ${sp.name}` : sp.name}</option>)}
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
  const one = useOneRow() && !s.bare;
  return (
    <header className={`topbar${one ? ' one-row' : ''}`}>
      {/* (shell-83) No 'Map Maker' word: the project's name is at the right. */}
      <MenuBar />
      {one ? <StudioBar /> : <div className="spacer" />}
      {/* (shell-84, history-113; start-43, D555) The project open, its whole name (on hover where cut): a click opens the projects. */}
      {/* (D11002) Saving online: a small cloud beside the project's name (nothing while it is off). */}
      <OnlineCloud />
      <button className="project-name" title={`${s.projectId}: the projects (Ctrl+O)`} onClick={() => s.showProjects()} data-testid="topbar-project">{s.projectId}</button>
      <SideSwitch />
    </header>
  );
}

