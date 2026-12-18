// The frame of the interface (D196, D234): the studios bar under the top bar (the five studios, Presentation's two
// pages, the map viewed, search, undo, saving or resetting the page's layout of panels, and at its right end the
// View button, D439), and the status bar.
import { MessagesButton } from '../components/Messages.tsx';
import { JobsPlace } from '../components/Jobs.tsx';
import { Help } from '../components/Help.tsx';
import { useHelp } from '../help.ts';
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.ts';
import { useEscapeCloses, keyWords } from '../keys.ts';
import { STUDIOS, PAGES, studioOf, hasTools, presents } from './studios.ts';
import { SearchBox } from '../components/Search.tsx';
import { MapChooser, CurrentDate } from './Bars.tsx';
import { visiblePanels } from './dock.ts';
import { firstMapOnly } from './Dock.tsx';
import { openMenu } from '../components/ContextMenu.tsx';
import { TOOLS, selectHint } from '../tools.ts';
import { STEP_HOW } from '../flat-tool-state.ts';
import { BUILD_STEPS, MAKE_STEPS, HELP_STEPS, flatOf } from '../../domain/flat.ts';
import { FlatTop } from '../components/FlatBuild.tsx';
import { UndoButtons, LastChange, SavedMark } from '../components/UndoButtons.tsx';
import { FLAT_TICKS, SHADOW_HOURS, flatNow, flatTicksOn, setFlatTick, setShadowHour } from '../flat-views.ts';

/** The studios, and what belongs to every one of them: the map viewed, search, undo and redo, the page's layout. */
export function StudioBar() {
  const s = useStore();
  const page = s.pageNow(), studio = studioOf(page), name = PAGES.find((p) => p.id === page)!.name;
  const saved = !!s.docks[page].saved;
  return (
    <nav className={`studio-bar${flatNow(s) ? ' has-flat' : ''}`} data-testid="studio-bar">
      <div className="studios" role="tablist" aria-label="Studios">
        {STUDIOS.map((st, i) => (
          <button key={st.id} role="tab" aria-selected={st.id === studio} className={`studio-tab ${st.id === studio ? 'on' : ''}`} title={keyWords(`${st.hint} (Alt+${i + 1})`)}
            onClick={() => s.setStudio(st.id)} data-testid={`studio-${st.id}`}>{st.name}</button>
        ))}
      </div>
      {studio === 'present' && (
        <div className="studio-pages" role="tablist" aria-label="Pages of Presentation">
          {PAGES.filter((p) => presents(p.id)).map((p) => (
            <button key={p.id} role="tab" aria-selected={p.id === page} className={`studio-page ${p.id === page ? 'on' : ''}`} onClick={() => s.setPage(p.id)} data-testid={`present-page-${p.id}`}>{p.name}</button>
          ))}
        </div>
      )}
      {s.cameFrom && s.world && <button className="small back-jump" onClick={() => s.goBack()} data-testid="back-jump"
        title={`Back to where you came from, with the same thing chosen (${keyWords('Alt+←')}, or the mouse's Back button)`}>← Back to {PAGES.find((p) => p.id === s.cameFrom!.page)?.name ?? 'the page before'}</button>}
      <MapChooser />
      {/* (shell-39, D553) Where no time bar or timeline shows the date (the Looks page), a small chip says it and changes it. */}
      {s.mode === 'world' && (s.world?.all('map_space').length ?? 0) > 0 && !visiblePanels(s.dockNow()).some((p) => p === 'timebar' || p === 'timeline' || p === 'shot-timeline')
        && <span className="date-chip" title="The date the map is shown at: type another to change it" data-testid="date-chip"><CurrentDate /></span>}
      <div className="spacer" />
      <FlatTop />
      <SearchBox />
      <UndoButtons />
      {/* (flatcity-19, D553) The panel layout's three lines behind one small button (and in the Window menu), not two
          buttons on every page's bar. */}
      {!firstMapOnly(s) && <button className="small layout-button" aria-label="Panel layout" data-testid="layout-menu" title={`The layout of ${name}'s panels: keep it, or put it back`}
        onClick={(e) => openMenu(e, [
          { label: 'Keep this panel layout', run: () => s.saveWorkspace(), testId: 'save-workspace' },
          { label: saved ? 'Back to my kept layout' : 'Back to the first layout', run: () => s.resetWorkspace(), testId: 'reset-workspace' },
          ...(saved ? [{ label: 'Back to the first layout (forgets the kept one)', run: () => s.resetWorkspace(true), testId: 'original-layout-bar' }] : []),
        ], `${name}'s panels`)}>▦</button>}
      <ViewButton />
    </nav>
  );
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
  // (D518, space-3) On the Timeline page the button steered only the small map: its ☰ offers the views there.
  if (!views.length || (s.mode === 'world' && s.pageNow() === 'timeline')) return null;
  const presenting = s.mode === 'present';
  // (D498, flatcity-5) A flat or city map's ticks, under Map: the close-up, the heights and the tilt. A mark on the
  // button while Heights or Tilted is on (the close-up is on from the start: it is named in the hover, not counted).
  const flat = flatNow(s), ticks = flat ? flatTicksOn(flat.f) : [], marked = flat ? Number(flat.f.heights) + Number(flat.f.tilt) : 0;
  return (
    <div className="view-box" ref={box}>
      <button className={`view-button ${open ? 'on' : ''}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} data-testid="view-button" data-view={now?.id ?? ''}
        title={(presenting ? 'How the shots show this map (kept with the map)' : 'The ways to see this map. Choosing one changes nothing of the map.') + (ticks.length ? ` Shown now: ${ticks.join(', ')}.` : '')}>
        <span className={`view-icon view-icon-${now?.id ?? 'map'}`} />View: <b>{now?.name ?? 'Map'}</b>{marked > 0 && <span className="view-mark" data-testid="view-mark">+{marked}</span>}<span className="view-caret">▾</span>
      </button>
      {open && (
        <div className="view-menu" role="menu" aria-label="Views of this map" data-testid="view-menu">
          {views.map((v) => (
            <button key={v.id} role="menuitemradio" aria-checked={v.on} className={`view-choice ${v.on ? 'on' : ''}`} disabled={!!v.disabled}
              onClick={() => { s.chooseView(v.id); setOpen(false); }} data-testid={`view-${v.id}`}>
              <span className={`view-icon view-icon-${v.id}`} />
              <span className="view-text"><b>{v.name}</b><small>{v.disabled ?? v.hint}</small></span>
            </button>
          ))}
          {flat && <div className="view-ticks" data-testid="view-ticks">
            {FLAT_TICKS.map((t) => (
              <label key={t.id} className="view-tick" title={t.hint}>
                <input type="checkbox" checked={t.on(flat.f)} onChange={(e) => setFlatTick(t.id, e.target.checked)} data-testid={`flat-${t.id}`} />
                <span className="view-text"><b>{t.name}</b><small>{t.hint}</small></span>
                {t.id === 'heights' && flat.f.heights && <span className="view-hour" title="The hour of the day the shadows are drawn at (a spring day; a guess of the app's to pick shadows by)">shadows at <select value={flat.f.hour} onChange={(e) => setShadowHour(Number(e.target.value))} data-testid="flat-hour">{SHADOW_HOURS.map((h) => <option key={h} value={h}>{h}:00</option>)}</select></span>}
              </label>
            ))}
          </div>}
          <div className="view-note">{flat ? 'Only how you see the map: nothing on it changes, and none of these is a step of Undo. The ticks are kept with the map; its pictures and exports show the same.' : presenting ? 'What the shots and exports show of this map.' : 'Only how you see the map: nothing of it changes.'}</div>
        </div>
      )}
    </div>
  );
}

/** Along the bottom: what the tool in hand does (or the page, where there are no tools), and the state of the history. */
export function StatusBar() {
  const s = useStore();
  const problems = s.problemCount();
  const page = s.pageNow();
  const tool = TOOLS.find((t) => t.id === s.tool);
  // (D500, shell-42) With help texts off the line names the page or the tool in hand only; its hint waits behind a ?.
  const quiet = !useHelp().on;
  const hint = (
        presents(page) ? 'Drag and scroll the preview to frame the shot; drag the date, the title and the boxes on it to place them.'
          : s.globeShown() ? <><b>Globe view</b> · This map on a globe in space. Drag to turn it, right-drag to look around, scroll to come closer, W A S D to fly; Space runs its clock. To draw, choose View › Map or Terrain (or take a tool in hand).</>
          : !hasTools(page) ? <><b>{STUDIOS.find((st) => st.id === studioOf(page))!.name}</b> · {page === 'timeline' ? '' : `${STUDIOS.find((st) => st.id === studioOf(page))!.hint}.`}{page === 'timeline' && s.timelineView === 'story' ? keyWords(storyHint(s.storyTool)) : page === 'timeline' ? keyWords(' Double-click empty time for a new event; drag an event to move it, its ends to retime it; drag over empty time to choose several; the right or middle button, or Shift, moves along; F zooms to the chosen, Home shows all.') : ' Click on the map to choose; the tools to draw with are in Map Studio and History.'}</>
          // (input-20) Every drawing tool's help says how to move the map with the tool in hand (not Shift+drag, which
          // draws); on a Mac the hints write the Command sign for Ctrl (input-32).
          // (flatcity-13) A building tool of a flat map: its own name and how-to.
          : tool?.id === 'build' && flatOf(s.world?.get('map_space', s.spaceId)) ? <><b>{[...BUILD_STEPS, ...MAKE_STEPS, ...HELP_STEPS].find((x) => x.id === s.flatTool.step)?.name ?? tool.name}</b> · {keyWords(STEP_HOW[s.flatTool.step] ?? tool.hint)}. To move the map: drag with the right or middle button.</>
          : tool ? <><b>{tool.name} ({tool.key})</b> · {keyWords(tool.id === 'select' ? selectHint(s.world, s.spaceId, page) : tool.hint)}{tool.id !== 'select' && !/right or middle/i.test(tool.hint) && ' To move the map: drag with the right or middle button.'}</> : null);
  // (The framing hint stays: present-12.)
  const named = presents(page) ? null : s.globeShown() ? <b>Globe view</b> : !hasTools(page) ? <b>{STUDIOS.find((st) => st.id === studioOf(page))!.name}</b> : tool ? <b>{tool.name} ({tool.key})</b> : null;
  // (start-44, D552) Before the first map: no hints about countries, and no History Health.
  const first = firstMapOnly(s);
  return (
    <div className="status-bar" data-testid="status-bar">
      {/* (shell-13, D553) One line, cut with … where it does not fit; the whole of it on hover. */}
      <span className="status-hint" data-testid="status-hint" onPointerEnter={(e) => { const el = e.currentTarget; el.title = el.scrollWidth > el.clientWidth ? el.textContent ?? '' : ''; }}>
        {first ? 'Choose the first map of this project.' : quiet && named ? <>{named}<Help label="What it does">{hint}</Help></> : hint}
      </span>
      <LastChange />
      <SavedMark />
      {/* (D502) Long jobs under way, and the notes of those that ended elsewhere, at the right. */}
      <JobsPlace />
      <MessagesButton />
      {/* (flatcity-49, D553) History Health named only when something needs mending; else a small ✓ (none on a map with
          no history yet, or in Presentation). History › History Health… always opens it. */}
      {!first && (problems ? <button className="small warn" onClick={() => s.set({ dialog: 'health' })} data-testid="health" title="Places where the history contradicts itself, and how to mend them">History Health ({problems})</button>
        : s.mode === 'world' && !presents(page) && ((s.world?.all('event').length ?? 0) > 1 || (s.world?.all('entity').length ?? 0) > 0) && <button className="small health-ok" onClick={() => s.set({ dialog: 'health' })} data-testid="health" aria-label="History Health: nothing to mend" title="History Health: nothing to mend">✓</button>)}
    </div>
  );
}

/** (D519, storyline-13) The story line's own moves, or the tip of its tool in hand. */
function storyHint(tool: string): string {
  if (tool === 'note') return ' Note: click on the story line where it goes, then type its words (Esc: put the tool down).';
  if (tool === 'text') return ' Words: click on the story line where they go, then type them (Esc: put the tool down).';
  if (tool === 'link') return ' Line: drag from an event, a picture or a note to another, or anywhere; Shift keeps the tool (Esc: put it down).';
  return ' Story line: click an event to choose it, double-click a note or words to type in them; the wheel zooms, Shift+wheel or a right-drag moves along, Ctrl+wheel moves up and down; the arrows nudge the thing placed that is chosen; Delete takes it out.';
}
