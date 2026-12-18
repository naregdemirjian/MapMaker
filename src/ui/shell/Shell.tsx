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
import { MapChooser } from './Bars.tsx';
import { TOOLS, selectHint } from '../tools.ts';
import { STEP_HOW } from '../flat-tool-state.ts';
import { BUILD_STEPS, MAKE_STEPS, HELP_STEPS, flatOf } from '../../domain/flat.ts';
import { FlatTop } from '../components/FlatBuild.tsx';
import { UndoButtons, LastChange } from '../components/UndoButtons.tsx';
import { FLAT_TICKS, SHADOW_HOURS, flatNow, flatTicksOn, setFlatTick, setShadowHour } from '../flat-views.ts';
import { VIEW_KEYS } from '../commands.ts';
import { terrainSourceOf } from '../../world-model/world-settings.ts';

/** The studios, and what belongs to every one of them: the map viewed, search, undo and redo, the page's layout. */
export function StudioBar() {
  const s = useStore();
  const page = s.pageNow(), studio = studioOf(page), name = PAGES.find((p) => p.id === page)!.name;
  const saved = !!s.docks[s.dockKey()].saved;
  return (
    <nav className={`studio-bar${flatNow(s) ? ' has-flat' : ''}`} data-testid="studio-bar">
      <div className="studios" role="tablist" aria-label="Studios">
        {STUDIOS.map((st, i) => (
          <button key={st.id} role="tab" aria-selected={st.id === studio} className={`studio-tab ${st.id === studio ? 'on' : ''}`} title={keyWords(`${st.hint} (Alt+${i + 1})`)}
            onClick={() => s.setStudio(st.id)} data-testid={`studio-${st.id}`}>{st.name}</button>
        ))}
      </div>
      {/* (shell-69, D529) Presentation's Shots | Export switch is at the top of its page, over the preview: the map chooser
          and the buttons here stay where they are in every studio. (Window › Presentation: Shots and Presentation: Export.) */}
      {s.cameFrom && s.world && <button className="small back-jump" onClick={() => s.goBack()} data-testid="back-jump"
        title={`Back to where you came from, with the same thing chosen (${keyWords('Alt+←')}, or the mouse's Back button)`}>← Back to {PAGES.find((p) => p.id === s.cameFrom!.page)?.name ?? 'the page before'}</button>}
      {/* (D530, mapstudio-96) Not on Map Studio: its Maps list does the same. */}
      {page !== 'map' && <MapChooser />}
      {/* (D530, mapstudio-58) One click hides countries, names, cities and characters while the ground is worked on. */}
      {page === 'map' && s.world && !s.onStarMap && <label className={`small ground-only${s.groundOnly ? ' on' : ''}`} title="Hide countries, borders, names, cities and characters while working here (What the map shows is not changed)" data-testid="ground-only">
        <input type="checkbox" checked={s.groundOnly} onChange={(e) => s.set({ groundOnly: e.target.checked })} /> Ground only</label>}
      <div className="spacer" />
      <FlatTop />
      <SearchBox />
      <UndoButtons />
      <span className="workspace-buttons">
        <button className="small" onClick={() => s.saveWorkspace()} data-testid="save-workspace"
          title={`Keep the layout of ${name}'s panels as it is now: Reset workspace returns to it`}>Keep this panel layout</button>
        <button className="small" onClick={() => s.resetWorkspace()} data-testid="reset-workspace"
          title={saved ? `Put ${name}'s panels back as they were saved (Window › Original layout: as they were at first)` : `Put ${name}'s panels back as they were at first`}>Reset workspace</button>
      </span>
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
        {/* (present-29, D528) In Presentation it sets what this map's shots show, kept with the map. */}
        <span className={`view-icon view-icon-${now?.id ?? 'map'}`} />{presenting ? 'Shots show' : 'View'}: <b>{now?.name ?? 'Map'}</b>{marked > 0 && <span className="view-mark" data-testid="view-mark">+{marked}</span>}<span className="view-caret">▾</span>
      </button>
      {open && (
        <div className="view-menu" role="menu" aria-label="Views of this map" data-testid="view-menu">
          {views.map((v) => (
            <button key={v.id} role="menuitemradio" aria-checked={v.on} className={`view-choice ${v.on ? 'on' : ''}`} disabled={!!v.disabled}
              onClick={() => { s.chooseView(v.id); setOpen(false); }} data-testid={`view-${v.id}`}>
              <span className={`view-icon view-icon-${v.id}`} />
              <span className="view-text"><b>{v.name}</b><small>{v.disabled ?? v.hint}</small></span>
              {VIEW_KEYS[v.id] && <kbd className="view-key">{keyWords(VIEW_KEYS[v.id]!)}</kbd>}
            </button>
          )).flatMap((b, i) => (views[i].id === 'terrain' && !presenting && terrainSourceOf(s.world?.get('map_space', s.spaceId)) ? [b,
            // (D530, mapstudio-70) The terrain's look, straight from its view.
            <button key="terrain-look" className="view-sub link" onClick={() => { s.set({ dialog: 'show' }); setOpen(false); }} data-testid="view-terrain-look">Terrain look…</button>] : [b]))}
          {flat && <div className="view-ticks" data-testid="view-ticks">
            {FLAT_TICKS.map((t) => (
              <label key={t.id} className="view-tick" title={t.hint}>
                <input type="checkbox" checked={t.on(flat.f)} onChange={(e) => setFlatTick(t.id, e.target.checked)} data-testid={`flat-${t.id}`} />
                <span className="view-text"><b>{t.name}</b><small>{t.hint}</small></span>
                {t.id === 'heights' && flat.f.heights && <span className="view-hour" title="The hour of the day the shadows are drawn at (a spring day; a guess of the app's to pick shadows by)">shadows at <select value={flat.f.hour} onChange={(e) => setShadowHour(Number(e.target.value))} data-testid="flat-hour">{SHADOW_HOURS.map((h) => <option key={h} value={h}>{h}:00</option>)}</select></span>}
              </label>
            ))}
          </div>}
          <div className="view-note">{flat ? 'Only how you see the map: nothing on it changes, and none of these is a step of Undo. The ticks are kept with the map; its pictures and exports show the same.' : presenting ? 'What the shots and exports show of this map. For a globe, choose Globe as the Projection in the shot\'s Camera.' : 'Only how you see the map: nothing of it changes.'}</div>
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

/** Along the bottom: what the tool in hand does (or the page, where there are no tools), and the state of the history. */
export function StatusBar() {
  const s = useStore();
  const problems = s.problemCount();
  const page = s.pageNow();
  const tool = TOOLS.find((t) => t.id === s.tool);
  // (D500, shell-42) With help texts off the line names the page or the tool in hand only; its hint waits behind a ?.
  const quiet = !useHelp().on;
  const hint = (
        // (present-70, D529) With no shot chosen, how to choose one; the framing hint steps aside after a few visits.
        presents(page) ? (!s.shotId ? 'Choose a shot on the left, or make one with + Shot.' : framingVisits() > 5 ? <><b>Presentation</b> · {page === 'shots' ? 'Shots' : 'Export'}</> : 'Drag and scroll the preview to frame the shot; drag the date, the title and the boxes on it to place them.')
          : s.globeShown() ? <><b>Globe view</b> · This map on a globe in space. Drag to turn it, right-drag to look around, scroll to come closer, W A S D to fly; Space runs its clock. To draw, choose View › Map or Terrain (or take a tool in hand).</>
          : !hasTools(page) ? <><b>{STUDIOS.find((st) => st.id === studioOf(page))!.name}</b> · {STUDIOS.find((st) => st.id === studioOf(page))!.hint}.{page === 'timeline' && s.timelineView === 'story' ? keyWords(storyHint(s.storyTool)) : page === 'timeline' ? keyWords(' Double-click empty time for a new event; drag an event to move it, its ends to retime it; drag over empty time to choose several; the right or middle button, or Shift, moves along; F zooms to the chosen, Home shows all.') : ' Click on the map to choose; the tools to draw with are in Map Studio and History.'}</>
          // (input-20) Every drawing tool's help says how to move the map with the tool in hand (not Shift+drag, which
          // draws); on a Mac the hints write the Command sign for Ctrl (input-32).
          // (flatcity-13) A building tool of a flat map: its own name and how-to.
          : tool?.id === 'build' && flatOf(s.world?.get('map_space', s.spaceId)) ? <><b>{[...BUILD_STEPS, ...MAKE_STEPS, ...HELP_STEPS].find((x) => x.id === s.flatTool.step)?.name ?? tool.name}</b> · {keyWords(STEP_HOW[s.flatTool.step] ?? tool.hint)}. To move the map: drag with the right or middle button.</>
          : tool ? <><b>{tool.name} ({tool.key})</b> · {keyWords(tool.id === 'select' ? selectHint(s.world, s.spaceId, page) : tool.hint)}{tool.id !== 'select' && !/right or middle/i.test(tool.hint) && ' To move the map: drag with the right or middle button.'}</> : null);
  // (The framing hint stays: present-12.)
  const named = presents(page) ? null : s.globeShown() ? <b>Globe view</b> : !hasTools(page) ? <b>{STUDIOS.find((st) => st.id === studioOf(page))!.name}</b> : tool ? <b>{tool.name} ({tool.key})</b> : null;
  return (
    <div className="status-bar" data-testid="status-bar">
      <span className="status-hint" data-testid="status-hint">
        {quiet && named ? <>{named}<Help label="What it does">{hint}</Help></> : hint}
      </span>
      <LastChange />
      {/* (D502) Long jobs under way, and the notes of those that ended elsewhere, at the right. */}
      <JobsPlace />
      <MessagesButton />
      <button className={`small ${problems ? 'warn' : ''}`} onClick={() => s.set({ dialog: 'health' })} data-testid="health" title="Places where the history contradicts itself, and how to mend them">
        History Health{problems ? ` (${problems})` : ' ✓'}
      </button>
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
