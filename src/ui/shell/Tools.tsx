// The tool strip down the left edge and the options bar of the tool in hand (D198, D205); the options of each tool
// (tidy stage, D213: moved here from Panels.tsx).
import { setOnion, useOnion } from '../lit-change.ts';
import { basemapSourceOf } from '../../world-model/world-settings.ts';
import { Help } from '../components/Help.tsx';
import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { FlatToolOptions, BuildTools, buildToolsLeft } from '../components/FlatBuild.tsx';
import { useStore, store, DEFAULT_STROKE, type Tool } from '../store.ts';
import { FoldOut } from '../components/FoldOut.tsx';
import { keyWords } from '../keys.ts';
import { isAlways, lastAnswer, setAlways } from '../answers.ts';
import { eventsHere } from '../events-here.ts';
import * as cmd from '../../domain/commands.ts';
import { SCULPT_TOOLS, tipped } from '../../terrain/sculpt.ts';
import { COMMON_BRUSHES, MORE_BRUSHES, chooseBrush } from '../sculpt-brush.ts';
import { openMenu } from '../components/ContextMenu.tsx';
import { BrushTipControl } from '../components/BrushTip.tsx';
import { RiverSettings } from '../components/RiverPanel.tsx';
import { BIOMES, type Biome } from '../../terrain/biomes.ts';
import { fromStore, compare } from '../../core-time/index.ts';
import { sculptOf, isSpaceMap, terrainSourceOf, planetOf, simOf } from '../../world-model/world-settings.ts';
import { overSeaOf } from '../../render-engine/border-look.ts';
import { parseJSON } from '../../temporal-engine/engine.ts';
import { RecordLengthControls } from '../components/RecordLength.tsx';
import { FeatureToolOptions } from '../components/Features.tsx';
import { FieldToolOptions, DisasterToolOptions } from '../components/Fields.tsx';
import { SplitToolOptions } from '../components/SplitMerge.tsx';
import { SmartBrushControls } from '../components/SmartBrush.tsx';
import { RegionToolOptions } from '../components/Regions.tsx';
import { ReachToolOptions } from '../components/Reach.tsx';
import { givenWords, StandingChoice } from '../components/SystemStandings.tsx';
import { RangeReset } from './Reset.tsx';
import { TOOLS, toolsFor, stackOf, toolSaid, solarMap, HAND_TOOLS, type ToolInfo } from '../tools.ts';
import { GroundOptions } from '../components/GalaxyMapGround.tsx';
import { ToolIcon } from './ToolIcon.tsx';
import { fmt } from '../inputs.tsx';
import { outlinerLists } from '../panels/CastRows.tsx';
import { DrawToolOptions } from '../panels/DrawingLooks.tsx';
import { Icon } from '../components/Icon.tsx';

/** The biomes a brush can paint (D169), by their names. */
const BIOME_NAMES: Record<Biome, string> = { ice: 'Ice', tundra: 'Tundra', boreal: 'Northern forest', forest: 'Forest', grass: 'Grassland', steppe: 'Steppe', desert: 'Desert', savanna: 'Savanna', rainforest: 'Rainforest', rock: 'Bare rock' };

/** The border pen's draft: which one, take back a piece, finish, discard, resume another. */
function PenControls() {
  const s = useStore();
  const d = s.draft && s.draft.spaceId === s.spaceId ? s.draft : null;
  const others = s.drafts.filter((x) => x.id !== d?.id);
  return (
    <div className="pen-controls" data-testid="pen-controls">
      <select value={s.penCurves ? 'curves' : 'freehand'} onChange={(e) => s.set({ penCurves: e.target.value === 'curves' })} title="Curves: like Photoshop's pen. Freehand: like a brush." data-testid="pen-mode">
        <option value="curves">Curves</option><option value="freehand">Freehand</option>
      </select>
      {/* (D578, history-75) With a draft: Take back and Finish at hand; its name, Put back, New draft and the
          other drafts under "Drafts ▾". */}
      {d ? <>
        <button className="small" disabled={!d.pieces.length} onClick={() => s.penUndoPiece()} title={keyWords('Ctrl+Z or Backspace (with the pen, undo only touches the draft)')} data-testid="draft-undo">{d.curve?.length ? 'Take back last point' : 'Take back last piece'}</button>
        <button className="small primary" disabled={d.points.length < 3} onClick={() => s.finishDraft()} data-testid="draft-finish">Finish <span className="key">Enter</span></button>
        {/* (D537, history-90, D539 history-107) At once, with Undo in the note; called Delete, as everywhere. */}
        <button className="small danger" onClick={() => { const copy = d; s.discardDraft(d.id); s.result(`Deleted “${copy.name}”`, { label: 'Undo', run: () => s.restoreDraft(copy) }); }} data-testid="draft-discard">Delete draft</button>
        <FoldOut label={<>Drafts{others.length ? ` (${others.length + 1})` : ''}</>} title="This draft's name, Put back, a new draft, the other drafts" testId="draft-more">
          <div className="pen-drafts">
            <label>Name <input className="draft-name" value={d.name} onChange={(e) => s.renameDraft(d.id, e.target.value)} title="Name of this draft" data-testid="draft-name" /></label>
            <span className="muted">{d.points.length} points</span>
            <button className="small" onClick={() => s.penRedoPiece()} title={keyWords('Ctrl+Y')} data-testid="draft-redo">Put back</button>
            <button className="small" onClick={() => s.newDraft()} title="Keep this draft and start another">New draft</button>
            {others.length > 0 && <select value="" onChange={(e) => e.target.value && s.resumeDraft(e.target.value)} title="Carry on with another draft" data-testid="draft-resume">
              <option value="">Other drafts ({others.length})…</option>
              {others.map((x) => <option key={x.id} value={x.id}>{x.name} · {x.points.length} points{x.spaceId !== s.spaceId ? ` · ${s.world?.get('map_space', x.spaceId)?.name ?? 'another map'}` : ''}</option>)}
            </select>}
          </div>
        </FoldOut>
      </> : <><span className="muted">{s.penCurves ? 'Click for a corner, drag for a curve' : 'Press and drag to draw a border'}<Help text={s.penCurves ? 'Click: corner. Drag: curve. Click the line: add a point. Enter finishes.' : 'Drag to draw; let go and carry on any time; Enter finishes.'} /></span>
      {others.length > 0 && (
        <select value="" onChange={(e) => e.target.value && s.resumeDraft(e.target.value)} title="Carry on with another draft" data-testid="draft-resume">
          <option value="">Other drafts ({others.length})…</option>
          {others.map((x) => <option key={x.id} value={x.id}>{x.name} · {x.points.length} points{x.spaceId !== s.spaceId ? ` · ${s.world?.get('map_space', x.spaceId)?.name ?? 'another map'}` : ''}</option>)}
        </select>
      )}</>}
    </div>
  );
}

/** (words-10) Short names under the tools' icons: offered, kept on this computer, off unless turned on. */
const NAMES_KEY = 'mapmaker.toolNames';
let namesOn = (() => { try { return globalThis.localStorage?.getItem(NAMES_KEY) === '1'; } catch { return false; } })();
/** A tool's name cut to one short word for under its icon. */
export function shortToolName(t: ToolInfo): string {
  const own: Partial<Record<Tool, string>> = { lasso: 'Brush', polygon: 'Shape', pen: 'Pen', vertex: 'Points', reach: 'Advance', erase: 'Eraser', feature: 'Areas', place: 'Cities', systems: 'Stars', 'draw-pen': 'Pen', 'draw-brush': 'Brush' };
  return own[t.id] ?? t.name.split(/[\s,]/)[0];
}

/** The tools, down the left edge: icons in groups, each with its key (D198). */
export function ToolStrip() {
  const s = useStore();
  const [names, setNames] = useState(namesOn);
  const turnNames = () => { namesOn = !names; setNames(namesOn); try { globalThis.localStorage?.setItem(NAMES_KEY, namesOn ? '1' : '0'); } catch { /* storage may be unavailable */ } };
  const page = s.pageNow();
  // (D390) A flat map's building tools take the strip's place: a column of them, their choices beside it.
  if (buildToolsLeft(s)) return <BuildTools />;
  const tools = toolsFor(s.world!, s.spaceId, page === 'map' ? 'map' : page === 'looks' ? 'looks' : 'history');
  // Stacked tools take one place, at the first of them (D205).
  const slots: Array<{ tools: ToolInfo[]; stack: string | null }> = [];
  for (const t of tools) {
    const k = stackOf(t.id), last = slots[slots.length - 1];
    if (k && last?.stack === k) last.tools.push(t); else slots.push({ tools: [t], stack: k });
  }
  return (
    <div className={`tool-strip ${names ? 'named' : ''}`} role="toolbar" aria-label="Tools" aria-orientation="vertical" data-testid="tool-strip">
      {slots.map((slot, i) => (
        <span key={slot.tools[0].id} className="tool-slot">
          {i > 0 && slots[i - 1].tools[0].group !== slot.tools[0].group && <span className="tool-sep" />}
          {slot.stack && slot.tools.length > 1 ? <ToolStack stack={slot.stack} tools={slot.tools} /> : <ToolButton t={slot.tools[0]} />}
        </span>
      ))}
      <button className="tool-names-switch" onClick={turnNames} aria-pressed={names} title={names ? 'Hide the tools\' names' : 'Show a short name under each tool'} data-testid="tool-names">{names ? '×' : 'Aa'}</button>
    </div>
  );
}

function ToolButton({ t: given, stacked, onPointerDown, holdsPen }: { t: ToolInfo; stacked?: boolean; onPointerDown?: (e: React.PointerEvent) => void; holdsPen?: boolean }) {
  const s = useStore();
  const t = toolSaid(given, solarMap(s.world, s.spaceId));
  // (D496) An unfinished border draft is kept between visits, but showed only once the Border pen was picked up: a
  // small dot on the pen's button (or on the stack that holds it) says one is waiting.
  const waiting = (t.id === 'pen' || holdsPen) && s.tool !== 'pen' ? s.drafts.filter((d) => d.points.length > 0).length : 0;
  // (shell-61) The tool's name and key beside it at once on hover (the system's slow hint keeps the rest).
  const [near, setNear] = useState<DOMRect | null>(null);
  return (<>
    {near && createPortal(<div className="tool-name-tip" style={{ left: near.right + 6, top: near.top + near.height / 2 }} data-testid="tool-name-tip">{t.name} <span className="key">{t.key}</span></div>, document.body)}
    <button onPointerEnter={(e) => setNear(e.currentTarget.getBoundingClientRect())} onPointerLeave={() => setNear(null)} className={`tool ${s.tool === t.id ? 'on' : ''} ${stacked ? 'stacked' : ''} ${waiting ? 'waiting' : ''}`} title={`${t.name} (${t.key})${stacked ? ' · hold for the others' : ''}\n${shortHint(t)}${waiting ? `\n${waiting === 1 ? 'A border draft is waiting' : `${waiting} border drafts are waiting`}: the Border pen carries on with ${waiting === 1 ? 'it' : 'them'}.` : ''}`} aria-label={t.name} aria-pressed={s.tool === t.id}
      onClick={() => { s.leaveGlobe(); s.set({ tool: t.id }); }} onPointerDown={onPointerDown} data-testid={`tool-${t.id}`}><ToolIcon id={t.id} /><span className="tool-key" aria-hidden="true">{t.key}</span><span className="tool-short">{shortToolName(t)}</span>{waiting > 0 && <span className="tool-waiting" data-testid="draft-waiting" />}</button>
  </>);
}

/** The last tool used of each stack: the one it shows. */
const stackFace = new Map<string, Tool>();

/**
 * Tools stacked in one place (D205), as in Photoshop: the one last used shows, with a mark at its corner;
 * resting the pointer on it, or holding it pressed, slides the others out beside it, each with its key.
 */
function ToolStack({ stack, tools }: { stack: string; tools: ToolInfo[] }) {
  const s = useStore();
  const [open, setOpen] = useState<null | { left: number; top: number }>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const slot = useRef<HTMLSpanElement | null>(null);
  if (tools.some((t) => t.id === s.tool)) stackFace.set(stack, s.tool);
  const face = tools.find((t) => t.id === stackFace.get(stack)) ?? tools[0];
  const show = () => { const r = slot.current?.getBoundingClientRect(); if (r) setOpen({ left: r.right + 2, top: r.top }); };
  const later = (ms: number, f: () => void) => { if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(f, ms); };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return (
    // (D578, history-67) Not opened by a pointer passing by: a press held on the tool, or a click on its corner mark
    // (bigger, and named), slides out the others; the pointer leaving them puts them away.
    <span className="tool-stack" ref={slot} data-testid={`tool-stack-${stack}`}
      onPointerEnter={() => { if (open && timer.current) clearTimeout(timer.current); }} onPointerLeave={() => { if (open) later(400, () => setOpen(null)); else if (timer.current) clearTimeout(timer.current); }}
      onPointerUp={() => { if (!open && timer.current) clearTimeout(timer.current); }}>
      <ToolButton t={face} stacked onPointerDown={() => later(350, show)} holdsPen={tools.some((t) => t.id === 'pen')} />
      <button className="tool-stack-more" onClick={(e) => { e.stopPropagation(); if (open) setOpen(null); else show(); }} aria-haspopup="menu" aria-expanded={!!open}
        title={`More tools here: ${tools.filter((t) => t.id !== face.id).map((t) => t.name).join(', ')}`} aria-label={`More tools here: ${tools.filter((t) => t.id !== face.id).map((t) => t.name).join(', ')}`} data-testid={`tool-stack-more-${stack}`} />
      {open && (
        <div className="tool-flyout" role="menu" aria-label="Tools stacked here" style={{ left: open.left, top: open.top }} data-testid={`tool-flyout-${stack}`}
          onPointerEnter={() => { if (timer.current) clearTimeout(timer.current); }}>
          {tools.map((t) => (
            <button key={t.id} role="menuitemradio" aria-checked={s.tool === t.id} className={`tool-flyout-item ${s.tool === t.id ? 'on' : ''}`} title={t.hint}
              onClick={() => { stackFace.set(stack, t.id); s.leaveGlobe(); s.set({ tool: t.id }); setOpen(null); }} data-testid={t.id === face.id ? undefined : `tool-${t.id}`}>
              <span className="tool-flyout-mark">{s.tool === t.id ? '■' : ''}</span><ToolIcon id={t.id} size={16} /><span className="tool-flyout-name">{t.name}</span><span className="tool-flyout-key">{t.key}</span>
            </button>
          ))}
        </div>
      )}
    </span>
  );
}

/**
 * What the tool in hand needs besides its button, in a bar of its own above the map and the panels. The bar
 * keeps one height whichever tool is chosen, so the map keeps its size and place (a map that changes size is
 * drawn again in full); options that need a second line lie over the top edge of what is below.
 */
/** (D578, history-18) Tools whose options already hold a line saying how they are used. */
const OWN_HINT = new Set<Tool>(['vertex', 'systems', 'lanes', 'build', 'sculpt', 'field', 'disaster', 'split', 'regions', 'reach', 'feature', 'shape', 'draw-pen', 'draw-text', 'draw-brush', 'place']);
/** A tool's hint to its first sentence (the Select tool: what a click does). */
function shortHint(t: ToolInfo): string {
  if (t.id === 'select') return 'Click a country, city or thing to choose it';
  const first = t.hint.split(/(?<=\.)\s|\s·\s/)[0].trim();
  return first.replace(/\.$/, '');
}

/**
 * (words-1) What each stroke of a land tool means, set once on its bar and kept: asked each time (the window after
 * the stroke), from the date viewed without an event, or into an event (recording into it, as the Time bar's
 * Record does).
 */
function StrokeMeans() {
  const s = useStore();
  const w = s.world!;
  const now = s.recordEventId ? `event:${s.recordEventId}` : isAlways('paint') && lastAnswer('paint')?.choice === 'correct' ? 'correct' : 'ask';
  const evs = eventsHere().map((x) => ({ x, d: Math.abs(x.start_day - s.time.day) })).sort((a, b) => a.d - b.d).slice(0, 12).map((o) => o.x).sort((a, b) => a.start_day - b.start_day);
  const rec = s.recordEventId ? w.get('event', s.recordEventId) : null;
  const pick = (v: string) => {
    if (v.startsWith('event:')) { setAlways('paint', null); s.set({ recordEventId: v.slice(6) }); return; }
    if (s.recordEventId) s.set({ recordEventId: null });
    setAlways('paint', v === 'correct' ? { choice: 'correct' } : null);
    s.set({});
  };
  return (
    <label className="inline" title="What a stroke means, kept until changed here: the window after each stroke, a change from the date viewed without an event, or a change in an event (recorded into it)">Each stroke
      <select value={now} onChange={(e) => pick(e.target.value)} data-testid="stroke-means">
        <option value="ask">Asks what it means</option>
        <option value="correct">From the date viewed, no event</option>
        <optgroup label="In an event">
          {rec && !evs.some((x) => x.id === rec.id) && <option value={`event:${rec.id}`}>In “{rec.name}”</option>}
          {evs.map((x) => <option key={x.id} value={`event:${x.id}`}>In “{x.name}”</option>)}
        </optgroup>
      </select>
    </label>
  );
}

/** (D677) The borders of a moment before, faintly under the pen. */
function OnionSkin() {
  const on = useOnion();
  return <label className="check inline" title="The borders of a moment before the date viewed, dashed and faint, where they are gone since" data-testid="onion-skin"><input type="checkbox" checked={on} onChange={(e) => setOnion(e.target.checked)} />Onion skin</label>;
}

export function ToolOptions() {
  const s = useStore();
  const w = s.world!;
  const owners = outlinerLists(s).political;
  const rec = s.recordEventId ? w.get('event', s.recordEventId) : null;
  const found = TOOLS.find((t) => t.id === s.tool), solar = solarMap(w, s.spaceId);
  // (space-54, D545) A new country or faction made from the tool's list, and given at once.
  const newOwner = () => { void s.askText('New country or faction', 'Its name', '', 'Make it').then((name) => {
    if (!name?.trim()) return;
    const id = s.execute((wd) => cmd.createEntity(wd, { type_id: 'polity', name: name.trim() }));
    if (id) s.set({ paintValue: id });
  }); };
  const tool = found && toolSaid(found, solar), byHand = HAND_TOOLS.includes(s.tool) && s.galaxyMap(); // (D3060: on a galaxy's 2D map)
  // (Words of explanation cut short to one line: the whole of them on hovering.)
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => { for (const el of bar.current?.querySelectorAll<HTMLElement>('.toolbar.sub > .muted') ?? []) { const t = el.textContent ?? ''; if (el.title !== t) el.title = t; } });
  // Options that need more than a line lie over what is below the bar: the panels either side move what they hold
  // down by as much (styles.css), so that their tabs and headings are not covered.
  useEffect(() => {
    const inner = bar.current?.querySelector<HTMLElement>('.tool-options');
    if (!inner) return;
    const fit = () => document.documentElement.style.setProperty('--options-over', `${Math.max(0, inner.offsetHeight - 37)}px`);
    const ro = new ResizeObserver(fit);
    ro.observe(inner);
    fit();
    return () => { ro.disconnect(); document.documentElement.style.removeProperty('--options-over'); };
  }, []);
  return (
    <div className="options-bar" data-testid="options-bar" ref={bar}>
    <div className="tool-options-anchor"><div className="tool-options">
      <span className="tool-name" data-testid="tool-name">{tool?.name}</span>
      {/* (D578, history-18) One short hint for every tool, here just above the map (the bottom line keeps the keys);
          not where the tool's own options already say how it is used. */}
      {tool && !OWN_HINT.has(tool.id) && !byHand && <span className="muted tool-hint" title={tool.hint} data-testid="tool-hint">{shortHint(tool)}</span>}
      {s.tool === 'systems' && isSpaceMap(w.get('map_space', s.spaceId)) && (
        <div className="toolbar sub" data-testid="systems-options">
          <label className="inline">Give to
            <select value={s.paintValue ?? ''} onChange={(e) => (e.target.value === '__new' ? newOwner() : s.set({ paintValue: e.target.value || null }))} data-testid="systems-owner">
              <option value="" title="No longer held">Nobody</option>
              {owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              <option value="__new">New country or faction…</option>
            </select>
          </label>
          <StandingChoice testId="systems-as" />
          <span className="muted" data-testid="systems-hint">{solar ? 'Click a planet' : 'Click a star'}, or hold Ctrl and drag a box around several: {givenWords(s.spaceId, s.paintValue)} from {rec ? `"${rec.name}"` : fmt(s.time)}.</span>
        </div>
      )}
      {s.tool === 'lanes' && isSpaceMap(w.get('map_space', s.spaceId)) && (
        <div className="toolbar sub" data-testid="lanes-options">
          <label className="inline">Belonging to
            <select value={s.paintValue ?? ''} onChange={(e) => (e.target.value === '__new' ? newOwner() : s.set({ paintValue: e.target.value || null }))} data-testid="lanes-owner">
              <option value="">Nobody in particular</option>
              {owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              <option value="__new">New country or faction…</option>
            </select>
          </label>
          <span className="muted" data-testid="lanes-hint">{solar ? 'Click a planet' : 'Click a star'}, then another: a lane between them from {rec ? `"${rec.name}"` : fmt(s.time)}.{rec && rec.end_day !== null && <Help text="Click two stars: a lane growing from the first to the second over the event" />}</span>
        </div>
      )}
      {byHand && <GroundOptions />}
      {!byHand && (s.tool === 'lasso' || s.tool === 'polygon' || s.tool === 'pen') && (
        <div className="toolbar sub">
          <label className="inline">Give to
            {/* (D578, history-96, -33) The last few given land to first; "Nobody" at the end of the list. */}
            <select value={s.paintValue ?? ''} onChange={(e) => { s.set({ paintValue: e.target.value || null }); if (s.tool === 'pen' && s.draft) s.setDraftOwner(s.draft.id, e.target.value || null); }} data-testid="paint-owner">
              {(() => {
                const opt = (o: { id: string; name: string }, k = '') => { const locked = cmd.isLocked(w, o.id); return <option key={k + o.id} value={o.id} disabled={locked}>{o.name}{locked ? ' (locked)' : ''}</option>; };
                const recent = s.recentOwners.map((id) => owners.find((o) => o.id === id)).filter((o): o is (typeof owners)[number] => !!o).slice(0, 5);
                return recent.length && owners.length > 8 ? <><optgroup label="Last used">{recent.map((o) => opt(o, 'r'))}</optgroup><optgroup label="All">{owners.map((o) => opt(o))}</optgroup></> : owners.map((o) => opt(o));
              })()}
              <option value="" title="The land is held by no one">Nobody</option>
            </select>
          </label>
          {/* (D580, feedback-20) A locked country in Give to: said at once, with the way to unlock it, before anything is drawn. */}
          {s.paintValue && cmd.isLocked(w, s.paintValue) && <span className="locked-note" data-testid="paint-owner-locked"><span className="muted" title="Its land and borders stay as they are until it is unlocked">Locked</span> <button className="small" onClick={() => s.execute((wd) => cmd.setLocked(wd, [s.paintValue!], false))} data-testid="paint-owner-unlock">Unlock</button></span>}
          <WrapsCoast />
          <StrokeMeans />
          <OnionSkin />
          {/* (D578, history-59) Today's borders as a guide, where it is wanted: while drawing (on the Earth's maps). */}
          {basemapSourceOf(w.get('map_space', s.spaceId)) === 'natural-earth' && <label className="check inline" title="Today's states and provinces drawn faintly over the map, to draw along (never part of it). Also in View › Guides." data-testid="territory-guides"><input type="checkbox" checked={s.guideStates} onChange={(e) => s.set({ guideStates: e.target.checked })} /> Guides</label>}
          {s.tool === 'pen' && <PenControls />}
          {/* (D579, history-115) The territory brush: its settings and the smart brush's under one "Brush ▾". */}
          {s.tool === 'pen' && !s.penCurves && <SmartBrushControls />}
          {s.tool === 'lasso' && <SmartBrushControls brush={<>
                <label title="Rounds the corners of your outline">Smoothing <input type="range" min={0} max={4} step={1} value={s.stroke.smoothness} onChange={(e) => s.set({ stroke: { ...s.stroke, smoothness: Number(e.target.value) } })} /><RangeReset def={DEFAULT_STROKE.smoothness} value={s.stroke.smoothness} /></label>
                <label title="Natural-looking irregularity, fixed once drawn">Irregularity <input type="range" min={0} max={20} step={1} value={s.stroke.irregularity} onChange={(e) => s.set({ stroke: { ...s.stroke, irregularity: Number(e.target.value), seed: (s.stroke.seed % 9973) + 1 } })} /><RangeReset def={DEFAULT_STROKE.irregularity} value={s.stroke.irregularity} /></label>
                <label title="Higher keeps more of the small wiggles in your outline">Detail <input type="range" min={0.3} max={6} step={0.1} value={7 - s.stroke.precision} onChange={(e) => s.set({ stroke: { ...s.stroke, precision: 7 - Number(e.target.value) } })} /><RangeReset def={7 - DEFAULT_STROKE.precision} value={7 - s.stroke.precision} /></label>
              </>} />}
        </div>
      )}
    {/* (D537, history-43) Border points changes a border at every date (unless asked otherwise after a drag): said in its row. */}
    {s.tool === 'vertex' && <div className="toolbar sub" data-testid="vertex-options"><span className="muted">Changes all dates: drag a border point (after the drag you can choose to move it from the date viewed instead).</span></div>}
    {s.tool === 'feature' && <FeatureToolOptions />}
    {(s.tool === 'shape' || s.tool === 'draw-pen' || s.tool === 'draw-text' || s.tool === 'draw-brush') && <DrawToolOptions />}
    {s.tool === 'sculpt' && <SculptToolOptions />}
      {s.tool === 'build' && <FlatToolOptions />}
    {s.tool === 'field' && <FieldToolOptions />}
    {s.tool === 'disaster' && <DisasterToolOptions />}
    {s.tool === 'split' && <SplitToolOptions />}
    {s.tool === 'regions' && <RegionToolOptions />}
    {s.tool === 'reach' && <ReachToolOptions />}
    {s.tool === 'place' && (
      <div className="toolbar sub">
        <label className="inline">Place
          <select value={s.placeValue ?? ''} onChange={(e) => s.set({ placeValue: e.target.value || null })} data-testid="place-character">
            <option value="">Choose…</option>
            {[['character', 'People'], ['settlement', 'Cities']].map(([type, title]) => (
              <optgroup key={type} label={title}>
                {w.all('entity').filter((e) => e.type_id === type).sort((a, b) => a.name.localeCompare(b.name)).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        {/* (D537, history-40) Make one here, then click the map to place it. */}
        {(['character', 'settlement'] as const).map((type) => (
          <button key={type} className="small" data-testid={`place-new-${type}`} onClick={async () => {
            const name = await store.askText(type === 'settlement' ? 'New city' : 'New person', 'Its name', '', 'Create');
            if (!name?.trim()) return;
            const id = store.execute((wd) => cmd.createEntity(wd, { type_id: type, name: name.trim() }));
            if (id) store.set({ placeValue: id, selection: { kind: 'entity', id }, multi: null });
          }}>{type === 'settlement' ? '+ City' : '+ Person'}</button>
        ))}
        {(() => { const city = s.placeValue ? w.get('entity', s.placeValue)?.type_id === 'settlement' : false; const start = city && s.placeFromStart && !s.recordEventId; return <>
          <span className="muted">{s.placeValue ? `Click the map to put ${w.get('entity', s.placeValue)?.name ?? 'them'} there ${start ? 'from the beginning' : `from ${fmt(s.time)} on`}.` : 'Or add one in Places'}</span>
          {city && !s.recordEventId && <label title="A city that stood before the history begins: there from the beginning (else from the date viewed)"><input type="checkbox" checked={s.placeFromStart} onChange={(e) => s.set({ placeFromStart: e.target.checked })} data-testid="place-from-start" /> From the beginning</label>}
        </>; })()}
      </div>
    )}
    {/* (D537, history-44) In History the Time bar says it, with Stop: said once. Elsewhere one slim piece, the change
        length in a ▾, the long explanation only the first time. */}
    {rec && !(s.pageNow() === 'history' && s.panelOpen('timebar')) && (
      <div className="record-banner" data-testid="recording">
        {/* (D499, scale-19) The name first, all of it on hover; the explanation gives way. */}
        <span className="rec-text" title={`Recording into “${rec.name}”`}><Icon name="record" size={12} /> Recording into “{rec.name}”</span>
        <RecordWords rec={rec} />
        <FoldOut label="Each change" title="How long each change you record takes" testId="record-length-more"><RecordLengthControls /></FoldOut>
        <button onClick={() => s.set({ recordEventId: null })} title={keyWords('Stop recording into this event (Ctrl+Shift+E)')} data-testid="record-stop">Stop <span className="key">{keyWords('Ctrl+Shift+E')}</span></button>
      </div>
    )}
    </div></div>
    </div>
  );
}

/** The sculpting brush (D98): which brush, its size and strength, and what a stroke changes. */
function SculptToolOptions() {
  const s = useStore();
  const w = s.world!;
  const space = w.get('map_space', s.spaceId);
  const b = s.sculpt;
  const strokes = sculptOf(space);
  const info = SCULPT_TOOLS.find((t) => t.id === b.tool)!;
  const set = (patch: Partial<typeof b>) => s.set({ sculpt: { ...b, ...patch } });
  const uses = info.strength > 0, river = b.tool === 'river';
  // (mapstudio-60) Painted biomes show only in a generated or simulated planet's satellite look.
  const biomes = !!planetOf(space) || !!simOf(space);
  const more = MORE_BRUSHES.map((g) => ({ ...g, ids: g.ids.filter((id) => id !== 'biome' || biomes || b.tool === 'biome') }));
  const rivers = strokes.filter((x) => x.tool === 'river').length;
  const name = (id: string) => SCULPT_TOOLS.find((t) => t.id === id)!;
  // (mapstudio-55) Taking every stroke away is in the bar's ⋯, said in full (drawn rivers are strokes too), with Undo.
  const clearAll = (e: React.MouseEvent) => openMenu(e, [{ label: strokes.length ? `Remove all ${strokes.length} stroke${strokes.length === 1 ? '' : 's'}${rivers ? ` (with ${rivers} drawn river${rivers === 1 ? '' : 's'})` : ''}` : 'No strokes to remove', disabled: !strokes.length, run: () => { const n = strokes.length; if (s.execute((wd) => cmd.clearTerrainStamps(wd, s.spaceId))) s.toast(`${n} stroke${n === 1 ? '' : 's'} removed.`, 'info', { label: 'Undo', run: () => s.undo() }); } }], 'Terrain');
  return (
    <div className="toolbar sub sculpt-options" data-testid="sculpt-options">
      {/* (mapstudio-52) The common brushes as buttons with their keys; the rest under More, in groups. */}
      <span className="seg sculpt-brushes" role="group" aria-label="Brush" title={info.hint}>
        {COMMON_BRUSHES.map((id, i) => <button key={id} className={`small ${b.tool === id ? 'on' : ''}`} aria-pressed={b.tool === id} onClick={() => chooseBrush(id)} title={`${name(id).name} (${i + 1})\n${name(id).hint}`} data-testid={`sculpt-brush-${id}`}>{name(id).name}</button>)}
      </span>
      <select className={COMMON_BRUSHES.includes(b.tool) ? '' : 'on'} value={COMMON_BRUSHES.includes(b.tool) ? '' : b.tool} onChange={(e) => e.target.value && chooseBrush(e.target.value as typeof b.tool)} title={COMMON_BRUSHES.includes(b.tool) ? 'The other brushes' : info.hint} data-testid="sculpt-brush">
        <option value="">More…</option>
        {COMMON_BRUSHES.includes(b.tool) ? null : <option value={b.tool} hidden>{info.name}</option>}
        {more.map((g) => <optgroup key={g.group} label={g.group}>{g.ids.map((id) => <option key={id} value={id}>{name(id).name}</option>)}</optgroup>)}
      </select>
      {river && <RiverDrawOptions />}
      {!river && <label className="inline" title={`${b.tool === 'coast-land' || b.tool === 'coast-sea' ? 'How ragged the coast is: the size of its bays and headlands' : 'The brush\'s radius on the ground'} ([ and ])`}>Size
        <input type="range" className="brush-slider" min={0} max={1} step={0.001} value={Math.log(b.radiusKm) / Math.log(5000)} onChange={(e) => set({ radiusKm: Math.max(1, Math.round(5000 ** Number(e.target.value))) })} aria-label="Size" data-testid="sculpt-size-slider" />
        <input type="number" min={1} max={5000} step={10} value={b.radiusKm} onChange={(e) => Number(e.target.value) > 0 && set({ radiusKm: Math.min(5000, Number(e.target.value)) })} data-testid="sculpt-size" /> km
      </label>}
      {uses && !river && (
        <label className="inline" title={`${b.tool === 'land' ? 'How high the new land stands' : b.tool === 'coast-land' ? 'How high the land rises inland' : b.tool === 'sea' || b.tool === 'coast-sea' ? 'How deep the new sea is' : 'How much the brush raises or lowers'} (Shift+[ and ])${b.tool === 'raise' || b.tool === 'lower' ? `; hold Alt to ${b.tool === 'raise' ? 'lower' : 'raise'} instead` : ''}`}>{b.tool === 'land' || b.tool === 'coast-land' ? 'Height' : b.tool === 'sea' || b.tool === 'coast-sea' ? 'Depth' : 'Strength'}
          <input type="range" className="brush-slider" min={0} max={1} step={0.001} value={Math.log(b.strength) / Math.log(10000)} onChange={(e) => set({ strength: Math.max(1, Math.round(10000 ** Number(e.target.value))) })} aria-label="Strength" data-testid="sculpt-strength-slider" />
          <input type="number" min={1} max={10000} step={50} value={b.strength} onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && v > 0) set({ strength: Math.min(10000, v) }); }} data-testid="sculpt-strength" /> m
        </label>
      )}
      {river && <RiverSettings value={b.river} onChange={(patch) => set({ river: { ...b.river, ...patch } })} idPrefix="river" />}
      {tipped(b.tool) && <BrushTipControl tip={b.tip} onChange={(tip) => set({ tip })} />}
      {b.tool === 'biome' && (
        <label className="inline" title="What grows where you paint, as the satellite look shows it">Biome
          <select value={b.biome} onChange={(e) => set({ biome: e.target.value as Biome })} data-testid="sculpt-biome">
            {(Object.keys(BIOMES) as Biome[]).map((k) => <option key={k} value={k}>{BIOME_NAMES[k]}</option>)}
          </select>
        </label>
      )}
      {/* (mapstudio-54) "At every date" rather than "the base world". (mapstudio-19: the brush's help is in its hover hint; one help line, the status line's.) */}
      <label className="inline shrinks" title="A change at every date holds whatever date is viewed; a dated change holds from the date viewed on">Changes
        <select value={b.dated ? 'dated' : 'base'} onChange={(e) => set({ dated: e.target.value === 'dated' })} data-testid="sculpt-when">
          <option value="base">at every date</option>
          <option value="dated">from {fmt(s.time)} on</option>
        </select>
      </label>
      <button className="small row-more icon-only" onClick={clearAll} title="More: remove all strokes" aria-label="More for Terrain" data-testid="sculpt-more"><Icon name="more" /></button>
    </div>
  );
}

/**
 * How a river is drawn (D220): with the pen, its points clicked one by one from its source (Enter or a double-click
 * finishes, Backspace takes the last back, Esc gives up), or with the brush, a stroke kept as the points where it turns.
 */
function RiverDrawOptions() {
  const s = useStore();
  const b = s.sculpt, pen = b.river.drawn === 'pen', n = s.riverDraft.length;
  const draw = (drawn: 'pen' | 'brush') => s.set({ sculpt: { ...b, river: { ...b.river, drawn } }, riverDraft: [] });
  return (
    <span className="inline river-draw">
      <span className="seg" role="group" aria-label="Draw the river with">
        <button className={`small ${pen ? 'on' : ''}`} onClick={() => draw('pen')} title="Click its points one by one, from its source to its mouth" data-testid="river-draw-pen">Pen</button>
        <button className={`small ${pen ? '' : 'on'}`} onClick={() => draw('brush')} title="Draw it in one stroke" data-testid="river-draw-brush">Brush</button>
      </span>
      {pen && n > 0 && <>
        <span className="muted" data-testid="river-draft-count">{n} point{n === 1 ? '' : 's'}</span>
        <button className="small" disabled={n < 2} onClick={() => s.finishRiver()} title="Make the river through these points (Enter)" data-testid="river-pen-finish">Finish</button>
        <button className="small" onClick={() => s.set({ riverDraft: [] })} title="Give up this river (Esc)" data-testid="river-pen-cancel">Cancel</button>
      </>}
    </span>
  );
}

/**
 * Whether the land of the country being drawn for wraps round the coast, ending there with the rest of its layer, or
 * carries on over the sea where it is drawn (D221; the country's own setting, in its panel too). Shown where the layer
 * being drawn on ends at the coast.
 */
function WrapsCoast() {
  const s = useStore();
  const w = s.world!;
  const layer = w.get('layer', s.layerId), owner = s.paintValue ? w.get('entity', s.paintValue) : null;
  const clips = !!layer && layer.kind === 'partition' && parseJSON<{ clipToLand?: boolean }>(layer.style, {}).clipToLand !== false && !!terrainSourceOf(w.get('map_space', s.spaceId));
  if (!owner || !clips) return null;
  const over = overSeaOf(owner.style);
  return (
    <label className="check inline" title={`Ticked: ${owner.name}'s land ends at the coast, its border wrapping round it. Unticked: its land and border carry on over the sea where drawn (a sea claim, waters of its own); for all of ${owner.name}'s land`}>
      {/* (D537, history-34) Said as what it is: the country's own setting, for all its land at every date. */}
      <input type="checkbox" checked={!over} onChange={(e) => s.execute((wd) => cmd.setEntityOverSea(wd, owner.id, !e.target.checked))} data-testid="paint-wraps-coast" /> {owner.name}’s land wraps round coasts (all dates)
    </label>
  );
}

/** (D537) Whether recording's long explanation has been shown already (once, in an earlier recording). */
let wordsShownNow = '';
function recordWordsSeen(): boolean {
  const id = store.recordEventId ?? '';
  try {
    if (localStorage.getItem('mapmaker.recordWordsSeen') === '1') return wordsShownNow !== id;
    localStorage.setItem('mapmaker.recordWordsSeen', '1');
  } catch { /* storage may be unavailable */ }
  wordsShownNow = id;
  return false;
}

/**
 * (D499) What recording does here, in the red bar: on Map Studio and Looks their own tools add nothing to an event
 * (journeys-8); in History, a stroke at a date before the event's start is filed at its start, so that is said with
 * a way there (journeys-1).
 */
function RecordWords({ rec }: { rec: { start_day: number; start_ms: number } }) {
  const s = useStore();
  const page = s.pageNow();
  if (page === 'map' || page === 'looks') return <span className="muted-red" data-testid="record-words">Its changes are drawn in History.</span>;
  const start = fromStore(rec.start_day, rec.start_ms);
  const c = compare(s.time, start);
  if (c < 0) return (
    <span className="muted-red rec-early" data-testid="record-early" title={`What you draw is filed at the event's start, ${fmt(start)}; the map shows ${fmt(s.time)}`}>
      Drawn as of {fmt(start)}, the event’s start; the map shows {fmt(s.time)}
      <button className="small" onClick={() => s.setTime(start)} data-testid="record-go-start">Go there</button>
    </span>
  );
  const words = `Everything you draw is added to this event${c > 0 ? `, as a change on ${fmt(s.time)}` : ''}.`;
  // (D537, history-44) Said in full the first time only; then on hovering the name.
  if (recordWordsSeen()) return null;
  return <span className="muted-red" title={words} data-testid="record-words">{words}</span>;
}
