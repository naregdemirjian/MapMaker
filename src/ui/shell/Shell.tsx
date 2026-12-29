// The frame of the interface (D196, D234): the studios bar under the top bar (the five studios, Presentation's two
// pages, the map viewed, search, undo, saving or resetting the page's layout of panels, and at its right end the
// View button, D439), and the status bar.
import { MessagesButton } from '../components/Messages.tsx';
import { JobsPlace } from '../components/Jobs.tsx';
import { Help } from '../components/Help.tsx';
import { useHelp } from '../help.ts';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useStore } from '../store.ts';
import { useEscapeCloses, keyWords } from '../keys.ts';
import { STUDIOS, PAGES, studioOf, hasTools, presents } from './studios.ts';
import { FindBox } from '../find/Find.tsx';
import { WayBack } from './WayBack.tsx';
import { MapChooser, CurrentDate } from './Bars.tsx';
import { MapCrumb } from '../components/Links.tsx';
import { visiblePanels } from './dock.ts';
import { firstMapOnly } from './Dock.tsx';
import { openMenu } from '../components/ContextMenu.tsx';
import { TOOLS, selectHint, toolSaid, solarMap, handKeysOf } from '../tools.ts';
import { STEP_HOW } from '../flat-tool-state.ts';
import { BUILD_STEPS, MAKE_STEPS, HELP_STEPS, flatOf } from '../../domain/flat.ts';
import { FlatTop } from '../components/FlatBuild.tsx';
import { UndoButtons, LastChange, SavedMark } from '../components/UndoButtons.tsx';
import { FLAT_TICKS, SHADOW_HOURS, flatNow, flatTicksOn, setFlatTick, setShadowHour, setTownLook, startSideLine, townNow } from '../flat-views.ts';
import { TOWN_LOOKS } from '../../domain/flat-town-look.ts';
import { terrainSourceOf, isSpaceMap } from '../../world-model/world-settings.ts';
import { globeScope } from '../map-views.ts';
import { savedViews } from '../../domain/views.ts';
import { openView, saveViewAsked, showViews, viewDate, viewSays } from '../saved-views.ts';
import { Icon, type IconName } from '../components/Icon.tsx';
import { PlanHint } from '../plan/PlanNotes.tsx';

/** The studios, and what belongs to every one of them: the map viewed, search, undo and redo, the page's layout. */
/** The icon of each way to see a map (its View button and menu). */
const VIEW_ICONS: Record<string, IconName> = { map: 'map', flat: 'map', light: 'terrain', terrain: 'terrain', globe: 'globe', orbits: 'orbits', row: 'row', '3d': '3d', chart: 'chart', picture: 'picture' };
const viewIcon = (id = 'map'): IconName => VIEW_ICONS[id] ?? 'map';

/** (D578, history-18) The keys of a drawing tool, for the bottom line (how it is used is said above the map). */
function toolKeys(id: string): string {
  switch (id) {
    case 'lasso': return 'I: Give to the country under the pointer · 1–9: the last chosen · 0: nobody.';
    case 'polygon': return 'Click its line: a point more · I, 1–9, 0: who gets it.';
    case 'pen': return 'Enter: finish · Ctrl+Z or Backspace: the last point back · Ctrl+Y: put it back.';
    case 'erase': return 'Drag across borders.';
    case 'vertex': return 'Double-click a border: a new point · Delete: the point under the pointer.';
    default: return '';
  }
}

export function StudioBar() {
  const s = useStore();
  const page = s.pageNow(), studio = studioOf(page), name = PAGES.find((p) => p.id === page)!.name;
  const saved = !!s.docks[s.dockKey()].saved;
  useAltHeld();
  return (
    <nav className={`studio-bar${flatNow(s) ? ' has-flat' : ''}`} data-testid="studio-bar">
      <div className="studios" role="tablist" aria-label="Studios">
        <HomeTab />
        {STUDIOS.map((st, i) => (
          <button key={st.id} role="tab" aria-selected={st.id === studio && !s.home} className={`studio-tab ${st.id === studio ? (s.home ? 'under' : 'on') : ''}`} title={keyWords(`${st.hint} (Alt+${i + 1})`)}
            onClick={() => s.setStudio(st.id)} data-testid={`studio-${st.id}`}>{st.name}<span className="alt-key" aria-hidden="true">Alt+{i + 1}</span></button>
        ))}
      </div>
      {/* (shell-69, D529) Presentation's Shots | Export switch is at the top of its page, over the preview: the map chooser
          and the buttons here stay where they are in every studio. (Window › Presentation: Shots and Presentation: Export.) */}
      <WayBack />
      {/* (D530, mapstudio-96) Not on Map Studio: its Maps list does the same. */}
      {page !== 'map' && <MapChooser />}
      {/* (D551) What a linked map is on, one click from there: in Map Studio too, where the chooser is left out. */}
      {page === 'map' && s.world && <MapCrumb />}
      {/* (D530, mapstudio-58) One click hides countries, names, cities and characters while the ground is worked on. */}
      {page === 'map' && s.world && !s.onStarMap && <label className={`small ground-only${s.groundOnly ? ' on' : ''}`} title="Hide countries, borders, names, cities and people while working here (What the map shows is not changed)" data-testid="ground-only">
        <input type="checkbox" checked={s.groundOnly} onChange={(e) => s.set({ groundOnly: e.target.checked })} /> Ground only</label>}
      {/* (shell-39, D553) Where no time bar or timeline shows the date (the Looks page), a small chip says it and changes it. */}
      {/* (D622) Not where the Looks stage bar over the map already shows the date. */}
      {s.mode === 'world' && (s.world?.all('map_space').length ?? 0) > 0 && !(page === 'looks' && !s.globeShown() && s.world?.get('map_space', s.spaceId) && !isSpaceMap(s.world.get('map_space', s.spaceId)!)) && !visiblePanels(s.dockNow()).some((p) => p === 'timebar' || p === 'timeline' || p === 'story-line' || p === 'shot-timeline')
        && <span className="date-chip" title="The date the map is shown at: type another to change it" data-testid="date-chip"><CurrentDate /></span>}
      <div className="spacer" />
      <FlatTop />
      <FindBox />
      <UndoButtons icons />
      {/* (flatcity-19, D553) The panel layout's three lines behind one small button (and in the Window menu), not two
          buttons on every page's bar. */}
      {!firstMapOnly(s) && <button className="small layout-button" aria-label="Panel layout" data-testid="layout-menu" title={`The layout of ${name}'s panels: keep it, or put it back`}
        onClick={(e) => openMenu(e, [
          { label: 'Keep this panel layout', run: () => s.saveWorkspace(), testId: 'save-workspace' },
          { label: saved ? 'Back to my kept layout' : 'Back to the first layout', run: () => s.resetWorkspace(), testId: 'reset-workspace' },
          ...(saved ? [{ label: 'Back to the first layout (forgets the kept one)', run: () => s.resetWorkspace(true), testId: 'original-layout-bar' }] : []),
        ], `${name}'s panels`)}><Icon name="panels" /></button>}
      <ViewButton />
    </nav>
  );
}

/** (D683) The project's own page, before the rooms it is worked on in (none before its first map; not of Plan's side). */
export function HomeTab() {
  const s = useStore();
  if (!s.world?.rows('map_space').length) return null;
  return <button role="tab" aria-selected={!!s.home} className={`studio-tab home-tab plan-hide ${s.home ? 'on' : ''}`} title={keyWords('The project: where you left off, its chapters, its diary, its saved views and its maps (Alt+0)')}
    onClick={() => s.openHome()} data-testid="studio-home"><Icon name="home" size={14} />Project<span className="alt-key" aria-hidden="true">Alt+0</span></button>;
}

/** (shell-100) While Alt is held alone, the studio tabs show their Alt+number (the page's class `alt-held`). */
function useAltHeld(): void {
  useEffect(() => {
    const root = document.documentElement;
    const on = (e: KeyboardEvent) => root.classList.toggle('alt-held', e.key === 'Alt' && !e.ctrlKey && !e.metaKey && !e.shiftKey);
    const off = () => root.classList.remove('alt-held');
    window.addEventListener('keydown', on, true);
    window.addEventListener('keyup', off, true);
    window.addEventListener('blur', off);
    return () => { window.removeEventListener('keydown', on, true); window.removeEventListener('keyup', off, true); window.removeEventListener('blur', off); off(); };
  }, []);
}

/**
 * The View button (D438, D439): the ways the map open can be seen, and no more (a planet map's Map, Terrain and Globe).
 * It changes nothing of the map. At the right end of the bar, the same place in every studio.
 */
function ViewButton() {
  const s = useStore();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('pointerdown', away, true);
    return () => window.removeEventListener('pointerdown', away, true);
  }, [open]);
  // (While it is open the keys are its own, D497: Escape closes it, and none reaches the map.)
  useEscapeCloses(() => setOpen(false), open);
  const views = s.viewsNow(), now = views.find((v) => v.on);
  const menu = useRef<HTMLDivElement>(null);
  // (D551, views-47) How many times the menu was opened on this computer (its footer is shown the first few).
  const [opened] = useState(openedTimes);
  const seen = () => { try { localStorage.setItem(FOOTER_KEY, String(openedTimes() + 1)); } catch { /* storage may be unavailable */ } };
  // (D551, views-45) Opened: the keyboard is in it, on the view that is on.
  useEffect(() => { if (open) (menu.current?.querySelector<HTMLElement>('.view-choice.on') ?? menu.current?.querySelector<HTMLElement>('.view-choice:not(:disabled)'))?.focus(); }, [open]);
  // (D518, space-3) On the Timeline page, and beside a chart, the button steered only the small map: its ☰ offers the views there.
  if (!views.length || s.atEvents()) return null;
  const presenting = s.mode === 'present';
  // (D498, flatcity-5) A flat or city map's ticks, under Map: the close-up, the heights and the tilt. A mark on the
  // button while Heights or Tilted is on (the close-up is on from the start: it is named in the hover, not counted).
  const flat = flatNow(s), ticks = flat ? flatTicksOn(flat.f) : [], marked = flat ? Number(flat.f.heights) + Number(flat.f.tilt) : 0;
  // (D551, views-44; shell-31) One view and nothing to tick: a plain label in the same place, no ▾ and no menu.
  const lone = views.length < 2 && !flat;
  // (D551, views-17) In Presentation it says what the shots show.
  const label = presenting ? 'Shots show:' : 'View:';
  if (lone) return (
    <div className={`view-box${presenting ? ' plan-hide' : ''}`}>
      <span className="view-button lone" data-testid="view-button" data-view={now?.id ?? ''} title={presenting ? 'What the shots and exports show of this map (saved with the map)' : 'The one way to see this map'}>
        <Icon name={viewIcon(now?.id)} className="view-icon" />{label} <b>{now?.name ?? 'Map'}</b>
      </span>
    </div>
  );
  return (
    <div className={`view-box${presenting ? ' plan-hide' : ''}`} ref={box}>
      <button className={`view-button ${open ? 'on' : ''}`} aria-haspopup="menu" aria-expanded={open} onClick={() => { if (!open) seen(); setOpen(!open); }} data-testid="view-button" data-view={now?.id ?? ''}
        onKeyDown={(e) => { if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !open) { e.preventDefault(); seen(); setOpen(true); } }}
        title={(presenting ? 'How the shots show this map (saved with the map)' : 'The ways to see this map. Choosing one changes nothing of the map.') + (ticks.length ? ` Shown now: ${ticks.join(', ')}.` : '')}>
        {/* (present-29, D528) In Presentation it sets what this map's shots show, kept with the map. */}
        <Icon name={viewIcon(now?.id)} className="view-icon" />{label} <b>{now?.name ?? 'Map'}</b>{marked > 0 && <span className="view-mark" data-testid="view-mark">+{marked}</span>}<span className="view-caret"><Icon name="down" size={12} /></span>
      </button>
      {open && (
        <div className="view-menu" role="menu" aria-label="Views of this map" data-testid="view-menu" ref={menu}
          onKeyDown={(e) => {
            // (D551, views-45) The arrows move through the choices; Enter takes the one with the focus.
            if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
            e.preventDefault();
            const items = [...(menu.current?.querySelectorAll<HTMLElement>('.view-choice:not(:disabled), .view-tick input, .view-line') ?? [])];
            const i = items.indexOf(document.activeElement as HTMLElement);
            items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
          }}>
          {views.map((v, i) => (
            <button key={v.id} role="menuitemradio" aria-checked={v.on} className={`view-choice ${v.on ? 'on' : ''}`} disabled={!!v.disabled}
              onClick={() => { s.chooseView(v.id); setOpen(false); }} data-testid={`view-${v.id}`} title={v.disabled ? undefined : v.hint}>
              <Icon name={viewIcon(v.id)} className="view-icon" />
              {/* (D551, views-46) The grey line only for a choice that cannot be taken: the hint is on hover. */}
              <span className="view-text"><b>{v.name}</b>{v.disabled && <small>{v.disabled}</small>}</span>
              {/* (D548, shell-32) Its key. */}
              {!presenting && i < 9 && <kbd className="view-key">{i + 1}</kbd>}
            </button>
          )).flatMap((b, i) => (views[i].id === 'terrain' && !presenting && terrainSourceOf(s.world?.get('map_space', s.spaceId)) ? [b,
            // (D530, mapstudio-70) The terrain's look, straight from its view.
            <button key="terrain-look" className="view-sub link plan-away" onClick={() => { s.set({ dialog: 'show' }); setOpen(false); }} data-testid="view-terrain-look">Terrain look…</button>] : [b]))}
          {flat && <div className="view-ticks" data-testid="view-ticks">
            {FLAT_TICKS.map((t) => (
              <label key={t.id} className="view-tick" title={t.hint}>
                <input type="checkbox" checked={t.on(flat.f)} onChange={(e) => setFlatTick(t.id, e.target.checked)} data-testid={`flat-${t.id}`} />
                <span className="view-text"><b>{t.name}</b></span>
                {t.id === 'heights' && flat.f.heights && <span className="view-hour" title="The hour of the shadows (a spring day).">shadows at <select value={flat.f.hour} onChange={(e) => setShadowHour(Number(e.target.value))} data-testid="flat-hour">{SHADOW_HOURS.map((h) => <option key={h} value={h}>{h}:00</option>)}</select></span>}
              </label>
            ))}
            <label className="view-tick" title={TOWN_LOOKS.find((l) => l.id === townNow(flat.f))?.hint}>
              <span className="view-text"><b>Buildings</b></span>
              <span className="view-hour"><select value={townNow(flat.f)} onChange={(e) => setTownLook(e.target.value)} data-testid="flat-town">{TOWN_LOOKS.map((l) => <option key={l.id} value={l.id} title={l.hint}>{l.name}</option>)}</select></span>
            </label>
            {!presenting && <button className="view-sub link" onClick={() => { startSideLine(); setOpen(false); }} data-testid="view-side-line" title="Drag a line on the map to see its buildings from the side">Side view along a line…</button>}
          </div>}
          {/* (D551, views-42) In Presentation the globe is not missing without a word. */}
          {presenting && s.world?.get('map_space', s.spaceId) && globeScope(s.world.get('map_space', s.spaceId)) && <div className="view-note" data-testid="view-globe-films">Films of the globe are made in the Globe view, under Pictures and films.</div>}
          {/* (D551, views-47) The footer only the first few times: the button's hover says the same. */}
          {(presenting || (flat && opened < FOOTER_TIMES)) && <div className="view-note">{flat ? 'Only how you see the map: nothing on it changes, and none of these is a step of Undo. The ticks are saved with the map; its pictures and exports show the same.' : 'Used for shots and exports. For a globe, choose Globe as the Projection in the shot\'s Camera.'}</div>}
          {/* (D682) What was looked at and kept, whichever map it is of. */}
          {!presenting && <div className="view-saved" data-testid="view-saved">
            {savedViews(s.world!).slice(0, 5).map((v) => <button key={v.id} className="view-line" title={`Back to “${v.name}”: ${viewSays(v)}`} onClick={() => { setOpen(false); openView(v.id); }} data-testid={`view-saved-${v.name}`}><span className="cut">{v.name}</span><span className="muted">{viewDate(v)}</span></button>)}
            {savedViews(s.world!).length > 5 && <button className="view-line plan-away" onClick={() => { setOpen(false); showViews(); }} data-testid="view-saved-all"><span className="cut">All {savedViews(s.world!).length} saved views…</span></button>}
            <button className="view-line plan-away" onClick={() => { setOpen(false); void saveViewAsked(); }} title="Keep what you look at now under a name: the map, the place, the date, the room and the layers" data-testid="view-save"><span className="cut">Save this view…</span></button>
          </div>}
          {!presenting && <div className="view-note view-keys">Keys: 1, 2, 3… for each; ` for the next.</div>}
        </div>
      )}
    </div>
  );
}

/** (present-70) How many times a shot's preview has been shown here: the framing hint steps aside after a few. */
let framingCounted = false;
function framingVisits(): number {
  let n = 0;
  try { n = Number(localStorage.getItem('mapmaker.framingHint') ?? 0) || 0; if (!framingCounted) { framingCounted = true; localStorage.setItem('mapmaker.framingHint', String(n + 1)); } } catch { /* (not kept) */ }
  return n;
}
const FOOTER_KEY = 'mapmaker.viewMenuOpened', FOOTER_TIMES = 3;
function openedTimes(): number { try { return Number(localStorage.getItem(FOOTER_KEY)) || 0; } catch { return 0; } }

// (looks-96) A drawing tool's long help in the status line the first few times it is taken; then its name and key,
// the help behind a ? (counted per tool, on this computer).
const TOOL_SEEN_KEY = 'mapmaker.toolHintSeen', TOOL_HINT_TIMES = 4;
function toolSeen(): Record<string, number> { try { return JSON.parse(localStorage.getItem(TOOL_SEEN_KEY) ?? '{}') as Record<string, number>; } catch { return {}; } }
function useToolSeen(id: string | undefined): number {
  const [n, setN] = useState(() => (id ? toolSeen()[id] ?? 0 : 0));
  useEffect(() => {
    if (!id || id === 'select') return;
    const all = toolSeen(), now = (all[id] ?? 0) + 1;
    setN(now - 1);
    try { localStorage.setItem(TOOL_SEEN_KEY, JSON.stringify({ ...all, [id]: now })); } catch { /* not kept */ }
  }, [id]);
  return n;
}

/** Along the bottom: what the tool in hand does (or the page, where there are no tools), and the state of the history. */
export function StatusBar() {
  const s = useStore();
  const problems = s.problemCount();
  const page = s.pageNow();
  const found = TOOLS.find((t) => t.id === s.tool), tool = found && toolSaid(found, solarMap(s.world, s.spaceId));
  const globeHere = s.globeShown(), room = PAGES.find((p) => p.id === page)!.name;
  const scope = globeHere ? globeScope(s.world?.get('map_space', s.spaceId)) : null, solarGlobe = scope === 'solar';
  // (D500, shell-42) With help texts off the line names the page or the tool in hand only; its hint waits behind a ?.
  const seen = useToolSeen(s.tool);
  const quiet = !useHelp().on || (!!tool && tool.id !== 'select' && !presents(page) && hasTools(page) && !globeHere && seen >= TOOL_HINT_TIMES);
  const hint = s.home ? (s.home === 'read' ? <><b>The story so far</b> · Click an event to go to it on the map. Esc: back.</> : <><b>The project</b> · Its chapters, its diary, and what is left to do.</>) : (
        // (present-70, D529) With no shot chosen, how to choose one; the framing hint steps aside after a few visits.
        presents(page) ? (!s.shotId ? 'Choose a shot in the clips below or the Shots strip on the left, or make one with + Shot.' : framingVisits() > 5 ? <><b>Presentation</b> · {page === 'shots' ? 'Shots' : 'Export'}</> : <>Drag to frame; drag the title, date and boxes to place them.<Help text="Drag and scroll to frame the shot; drag the title, date and boxes to place." /></>)
          // (D548, timeline-97) The globe's help only where the globe is the page's map: on the Timeline its own help; on a
          // solar system its own views.
          : globeHere ? <><b>Globe view</b> · {scope === 'system' ? 'Your solar system. Double-click a world, or its name, to select it. Drag to go round it, right-drag to move aside, middle-drag for forward and back, scroll to come closer or go out; Space runs its clock. Properties adds to the system and changes it; its worlds are dragged in View › Orbits.' : solarGlobe ? 'A planet of this solar system as a globe in space. Drag to go round it, right-drag to move aside, scroll to come closer; Space runs its clock. To see the whole system again, choose View › Orbits or Side by side.' : 'This map on a globe in space. Drag to go round it, right-drag to move aside, middle-drag for forward and back, scroll to come closer; Space runs its clock. To draw, choose View › Plain map or Terrain (or take a tool in hand).'}</>
          // (words-8, D685) The Timeline's events: the best tips; the rest on hover.
          : page === 'timeline' && s.timelineAs === 'list' ? <><b>Timeline</b> as a list · <span title={keyWords('A line written without a date has none yet: Ctrl+Enter gives it one. Alt+Up and Alt+Down move the chosen; Shift+Tab takes it out of the one it is in. The arrow keys go from line to line, open and fold. Ctrl+click adds one to the choice, Shift+click takes the run, Ctrl+A all. A click on a column’s name sorts by it.')}>Enter: a new line under the one chosen. Tab: part of the one above. Double-click a cell to change it there. F2: its name.</span></>
          : page === 'charts' ? <><b>Story line</b> · {chartHint(s.storyTool)}</>
          : page === 'timeline' ? <><b>Timeline</b> · <span title={keyWords('Drag an event to move it, its ends to retime it, onto another row to put it in that chapter; drag over empty time to choose several; the right or middle button, or Shift, moves along; F zooms to the chosen, Home shows all, Esc goes back a step.')}>Double-click an empty place for a new event there. Scroll to come closer: more names, then cards. Esc: back a step.</span></>
          // (input-20) Every drawing tool's help says how to move the map with the tool in hand (not Shift+drag, which
          // draws); on a Mac the hints write the Command sign for Ctrl (input-32).
          // (flatcity-13) A building tool of a flat map: its own name and how-to.
          : tool?.id === 'build' && flatOf(s.world?.get('map_space', s.spaceId)) ? <><b>{[...BUILD_STEPS, ...MAKE_STEPS, ...HELP_STEPS].find((x) => x.id === s.flatTool.step)?.name ?? tool.name}</b> · {keyWords(STEP_HOW[s.flatTool.step] ?? tool.hint)}. To move the map: drag with the right or middle button.</>
          // (D578, history-18) The tool's name and its keys: how it is used is said once, in the strip above the map
          // (the Select tool's hint is all keys; the whole hint of any tool on hover there).
          : tool ? <><b>{tool.name} ({tool.key})</b> · {tool.id === 'select' ? `${keyWords(selectHint(s.world, s.spaceId, page, s.viewNow() === 'row')).replace(/\.$/, '')} · \\: plan` : keyWords(handKeysOf(tool.id, s.spaceId) ?? toolKeys(tool.id))}{tool.id !== 'select' && !/right or middle/i.test(tool.hint) && ' To move the map: drag with the right or middle button.'}</> : null);
  // (The framing hint stays: present-12.)
  const named = s.home || presents(page) ? null : globeHere ? <b>Globe view</b> : !hasTools(page) ? <b>{room}</b> : tool ? <b>{tool.name} ({tool.key})</b> : null;
  // (start-44, D552) Before the first map: no hints about countries, and no History Health.
  const first = firstMapOnly(s);
  return (
    <div className="status-bar" data-testid="status-bar">
      {/* (shell-13, D553) One line, cut with … where it does not fit; the whole of it on hover. */}
      <span className="status-hint plan-away" data-testid="status-hint" onPointerEnter={(e) => { const el = e.currentTarget; el.title = el.scrollWidth > el.clientWidth ? el.textContent ?? '' : ''; }}>
        {first ? 'Choose your first map.' : quiet && named ? <>{named}<Help label="What it does">{hint}</Help></> : hint}
      </span>
      {/* (D666) In Plan the line says what can be done there. */}
      <PlanHint />
      <span className="plan-away status-now"><LastChange /><SavedMark /></span>
      {/* (D502) Long jobs under way, and the notes of those that ended elsewhere, at the right. */}
      <JobsPlace />
      <MessagesButton />
      {/* (flatcity-49, D553) History Health named only when something needs mending; else a small ✓ (none on a map with
          no history yet, (looks-85) nor on the Looks page or in Presentation). Events › History Health… always opens it. */}
      {!first && (problems ? <button className="small warn plan-hide" onClick={() => s.set({ dialog: 'health' })} data-testid="health" title="Places where the history contradicts itself, and how to mend them">History Health ({problems})</button>
        : s.mode === 'world' && !presents(page) && page !== 'looks' && ((s.world?.all('event').length ?? 0) > 1 || (s.world?.all('entity').length ?? 0) > 0) && <button className="small health-ok icon-only plan-hide" onClick={() => s.set({ dialog: 'health' })} data-testid="health" aria-label="History Health: nothing to mend" title="History Health: nothing to mend"><Icon name="check" /></button>)}
    </div>
  );
}

/** (D519, storyline-13) What can be done on a chart (the best of it; the rest on hover), or the tip of its tool in hand. */
function chartHint(tool: string): ReactNode {
  if (tool === 'note') return 'Note: click on the story line where it goes, then type its words. Esc: put the tool down.';
  if (tool === 'text') return 'Words: click on the story line where they go, then type them. Esc: put the tool down.';
  if (tool === 'link') return 'Line: drag from an event, a picture or a note to another, or anywhere; Shift keeps the tool. Esc: put it down.';
  return <span title={keyWords('Double-click a note or words to type in them. Shift+wheel or a right-drag moves along, Ctrl+wheel up and down. The arrows nudge the thing placed that is chosen; Delete takes it out.')}>Click an event to choose it, an empty place twice for a new one. The wheel zooms; a right-drag moves along.</span>;
}
