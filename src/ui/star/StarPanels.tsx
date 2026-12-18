import { keyWords } from '../keys.ts';
import { useState, useEffect } from 'react';
import { settled } from '../keep-typed.ts';
import { useStore, store, type Tool, type StarMode } from '../store.ts';
import type { World } from '../../world-model/world.ts';
import * as cmd from '../../domain/commands.ts';
import { type Instant, gregorian, fromStore, formatYear, compare, NEG_INF } from '../../core-time/index.ts';
import { BASE_EVENT_ID, type EffectRow } from '../../world-model/schema.ts';
import { basemapSourceOf } from '../../world-model/world-settings.ts';
import { isStarMap, starMapSettings, lonLatToPlane, steradiansToSquareLy } from '../../world-model/star-map.ts';
import { nearestStar } from '../../world-model/stars.ts';
import { shownStars } from '../../render-engine/stars.ts';
import { parseJSON, leafDescendants, type Resolution, type ClaimResolution, type TransitionSpec } from '../../temporal-engine/engine.ts';
import { lonLatToVec } from '../../geo-kernel/vec.ts';
import { stepChange } from './StarTimeline.tsx';
import { GroupChecks, eventVisible } from '../components/EventGroups.tsx';
import { NumberField } from '../inputs.tsx';
import { UndoButtons } from '../components/UndoButtons.tsx';
import { Help } from '../components/Help.tsx';
import { WhenSwitch } from './Territory.tsx';

/**
 * (starmap-38) Delete at once, with a short "Deleted … Undo" message, as the studios do (no "Are you sure?" box).
 * `then` runs after (the selection let go, the recording stopped).
 */
export function deleteNow(name: string, run: Parameters<typeof store.execute>[0], then?: () => void): void {
  let ok = false;
  store.execute((w, e) => { const r = run(w, e); ok = true; return r; });
  if (!ok) return;
  store.set({ selection: null });
  then?.();
  store.result(`Deleted “${name}”.`, { label: 'Undo', run: () => store.undo() });
}

export const fmt = (t: Instant, precision: 'year' | 'day' | 'minute' = 'day') => gregorian.format(t, precision);

export function DateField({ value, onChange, placeholder, allowEmpty, testId }: { value: Instant | null; onChange: (t: Instant | null) => void; placeholder?: string; allowEmpty?: boolean; testId?: string }) {
  const [text, setText] = useState(value ? fmt(value, value.ms ? 'minute' : 'day') : '');
  const [bad, setBad] = useState(false);
  useEffect(() => { setText(value ? fmt(value, value.ms ? 'minute' : 'day') : ''); setBad(false); }, [value?.day, value?.ms]);
  const commit = () => {
    if (!text.trim()) { if (allowEmpty) onChange(null); else setBad(true); return; }
    const p = gregorian.parse(text);
    if (!p) { setBad(true); return; }
    setBad(false);
    onChange(p.instant);
  };
  return (
    <input
      className={bad ? 'date-input bad' : 'date-input'} value={text} placeholder={placeholder ?? 'e.g. 14 May 1203, 500 BCE, 2241-03-02'}
      onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()}
      title="Dates: 14 May 1203 · May 1203 · 1203 · 500 BCE · 2241-03-02T04:05 · c. 3000 BCE" data-testid={testId}
    />
  );
}

/**
 * The app's number box (D483): typed numbers saved on Enter or on leaving it; a step of its arrows or the arrow keys, and
 * a drag up or down in it, at once. (This screen had a copy of its own that saved only on Enter or on leaving it: a
 * step waited for a click elsewhere, and a drag was never saved.)
 */
export { NumberField };

export function TopBar() {
  const s = useStore();
  const w = s.world!;
  s.engine!.ensure();
  const conflicts = s.engine!.conflicts;
  const spaces = w.all('map_space').sort((a, b) => a.sort_order - b.sort_order);
  const star = s.onStarMap;
  const changes = s.engine!.changeInstants();
  const hasChange = (dir: 1 | -1) => (dir > 0 ? changes.some((x) => compare(x, s.time) > 0) : changes.some((x) => compare(x, s.time) < 0));
  return (
    <header className="topbar">
      <div className="brand">Map Maker</div>
      <button className="project-name" title={`${s.projectId}: open or start a project`} onClick={() => s.showProjects()} data-testid="topbar-project">{s.projectId}</button>
      {star ? (
        // A star map has four modes; each shows only the tools for that kind of work.
        <div className="seg modes" data-testid="star-modes">
          {STAR_MODES.map((m, i) => (
            <button key={m.id} className={s.mode === 'world' && s.starMode === m.id ? 'on' : ''} title={keyWords(`${m.hint} (Alt+${i + 1})`)} onClick={() => s.setStarMode(m.id)} data-testid={`mode-${m.id}`}>{m.name}</button>
          ))}
          <button className={s.mode === 'present' ? 'on' : ''} title={keyWords('Shots: camera moves, animation and export (Alt+4)')} onClick={() => s.set({ mode: 'present', contextMenu: null })} data-testid="mode-shots">Shots</button>
        </div>
      ) : (
        <div className="seg">
          <button className={s.mode === 'world' ? 'on' : ''} onClick={() => s.set({ mode: 'world', presentCamera: null, playing: false })} data-testid="mode-world">World-building</button>
          <button className={s.mode === 'present' ? 'on' : ''} onClick={() => s.set({ mode: 'present' })} data-testid="mode-present">Presentation</button>
        </div>
      )}
      <select value={s.spaceId} onChange={(e) => s.switchSpace(e.target.value)} title="Which map you are looking at (the other maps open in the studios)" data-testid="world-select">
        {spaces.map((sp) => <option key={sp.id} value={sp.id}>{sp.name}</option>)}
      </select>
      {star && <button title="Add another map to this project: any kind (the gallery)" onClick={() => s.set({ dialog: 'new-world' })} data-testid="new-world">+ Map</button>}
      {/* (starmap-59) In Shots the date stays, greyed (a shot keeps its own dates), so nothing shifts. */}
      {(s.mode === 'world' || star) && (
        <div className={`datebar${s.mode !== 'world' ? ' off' : ''}`} title={s.mode !== 'world' ? "A shot shows the dates of its own history keys; the map's date is set in Stars, Territory and Style" : undefined}>
          {/* (starmap-121) Grey when there is no earlier or later change. */}
          <button onClick={() => stepChange(-1)} title={hasChange(-1) ? 'Previous change' : 'No earlier change'} disabled={s.mode !== 'world' || !hasChange(-1)}>|◀</button>
          <DateField value={s.time} onChange={(t) => t && s.mode === 'world' && s.setTime(t)} testId="current-date" />
          <button onClick={() => stepChange(1)} title={hasChange(1) ? 'Next change' : 'No later change'} disabled={s.mode !== 'world' || !hasChange(1)}>▶|</button>
          {star && s.starMode === 'territory' && <WhenSwitch />}
        </div>
      )}
      <div className="spacer" />
      {star && <button title={keyWords('Find any star, group, power, tool or command (Ctrl+F or Ctrl+K)')} onClick={() => s.set({ palette: true })} data-testid="open-palette">{keyWords('Search… (Ctrl+F)')}</button>}
      <UndoButtons icons />
      {/* (starmap-18) History Health comes into the bar by itself, with its count, when something needs fixing. */}
      {conflicts.length > 0 && <button className="warn" onClick={() => s.set({ dialog: 'health' })} data-testid="health-bar">History Health ({conflicts.length})</button>}
      {/* (dialogs-121, starmap-18, -19) Versions, History Health, Projects, Settings, the keys and Getting started in a ☰ at
          the right, so the bar fits a laptop. */}
      <details className={`list-menu top-menu${conflicts.length ? ' warn' : ''}`} data-testid="top-menu">
        <summary title={conflicts.length ? `${conflicts.length} problems in the history; Versions` : 'Versions and History Health'}>☰{conflicts.length ? ` ${conflicts.length}` : ''}</summary>
        <div className="popover column" onClick={(e) => (e.currentTarget.parentElement as HTMLDetailsElement).open = false}>
          <button onClick={() => s.set({ dialog: 'versions' })} title="Save a named version, restore versions and backups">Versions</button>
          <button className={conflicts.length ? 'warn' : ''} onClick={() => s.set({ dialog: 'health' })} data-testid="health">
            History Health{conflicts.length ? ` (${conflicts.length})` : ' ✓'}
          </button>
          <button onClick={() => s.showProjects()} title="The projects: open another, or make one" data-testid="top-projects">Projects</button>
          <hr />
          <button onClick={() => s.set({ dialog: 'settings' })}>Settings…</button>
          <button onClick={() => s.set({ dialog: 'shortcuts' })}>Keyboard shortcuts</button>
          <button onClick={() => s.set({ dialog: 'getting-started' })}>Getting started</button>
          <button onClick={() => s.set({ dialog: 'data-sources' })} data-testid="data-sources">Data sources and credits</button>
        </div>
      </details>
    </header>
  );
}

export const STAR_MODES: Array<{ id: StarMode; name: string; hint: string }> = [
  { id: 'stars', name: 'Stars', hint: 'Stars: add, name, rank, group and arrange the stars themselves' },
  { id: 'territory', name: 'Territory', hint: 'Territory: who holds what, and how that changes over time' },
  { id: 'style', name: 'Style', hint: 'Style: how the map is drawn' },
];

/** The territory tools (the same on a planet and on a star map), with their one-letter keys on a star map. */
export const TOOLS: Array<{ id: Tool; name: string; hint: string; key: string; icon: string }> = [
  { id: 'select', name: 'Select', key: 'V', icon: '➤', hint: 'Click to inspect a place; drag to move the map; wheel to zoom; Alt+wheel to rotate.' },
  { id: 'lasso', name: 'Territory brush', key: 'B', icon: '✎', hint: 'Draw around an area freehand. It is given to the owner chosen on the right.' },
  { id: 'polygon', name: 'Precise shape', key: 'P', icon: '⬠', hint: 'Click points; double-click or Enter to finish; Esc to cancel.' },
  { id: 'vertex', name: 'Border points', key: 'E', icon: '◇', hint: 'Drag a border point to correct the border shape for all time. Double-click a border to add a point; Delete removes the point under the cursor.' },
];

/** The countries and factions that can hold territory, in the order they are listed (and numbered) everywhere. */
export function powersOf(w: World) {
  return w.all('entity').filter((e) => e.type_id === 'polity' || e.type_id === 'faction').sort((a, b) => a.name.localeCompare(b.name));
}
/** (D507, starmap-11) The powers the keys 1 to 9 choose: the first nine made, so a new power never renumbers them. */
export function powerKeys(w: World): Array<ReturnType<typeof powersOf>[number]> {
  return powersOf(w).sort((a, b) => a.created_seq - b.created_seq).slice(0, 9);
}

export function ToolBar() {
  const s = useStore();
  return (
    <>
    <div className="toolbar">
      {TOOLS.map((t) => (
        <button key={t.id} className={s.tool === t.id ? 'on' : ''} title={keyWords(t.hint)} onClick={() => s.set({ tool: t.id })} data-testid={`tool-${t.id}`}>{t.name}</button>
      ))}
      <PaintOptions />
    </div>
    <RecordBanner />
    </>
  );
}

/** Who the territory tools give land to, and how freehand outlines are cleaned up. */
export function PaintOptions() {
  const s = useStore();
  const owners = powersOf(s.world!);
  return (
    <>
      {(s.tool === 'lasso' || s.tool === 'polygon') && (
        <>
          <label className="inline">Give to
            <select value={s.paintValue ?? ''} onChange={(e) => s.set({ paintValue: e.target.value || null })} data-testid="paint-owner">
              <option value="">Nobody (clear territory)</option>
              {owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </label>
          {s.tool === 'lasso' && <BrushSettings />}
        </>
      )}
    </>
  );
}

/** How freehand outlines are cleaned up. */
export function BrushSettings() {
  const s = useStore();
  return (
    <details className="brush-settings">
      <summary title="How freehand outlines are cleaned up">Brush settings ▾</summary>
      <div className="popover">
        <label title="Rounds the corners of your outline">Smoothing <input type="range" min={0} max={4} step={1} value={s.stroke.smoothness} onChange={(e) => s.set({ stroke: { ...s.stroke, smoothness: Number(e.target.value) } })} /><output className="slider-num">{s.stroke.smoothness}</output></label>
        <label title="Adds natural-looking irregularity. It is fixed once drawn and never changes afterwards.">Irregularity <input type="range" min={0} max={20} step={1} value={s.stroke.irregularity} onChange={(e) => s.set({ stroke: { ...s.stroke, irregularity: Number(e.target.value), seed: (s.stroke.seed % 9973) + 1 } })} /><output className="slider-num">{s.stroke.irregularity}</output></label>
        <label title="Higher keeps more of the small wiggles in your outline">Detail <input type="range" min={0.3} max={6} step={0.1} value={7 - s.stroke.precision} onChange={(e) => s.set({ stroke: { ...s.stroke, precision: 7 - Number(e.target.value) } })} /><output className="slider-num">{(7 - s.stroke.precision).toFixed(1)}</output></label>
      </div>
    </details>
  );
}

export function RecordBanner() {
  const s = useStore();
  const rec = s.recordEventId ? s.world!.get('event', s.recordEventId) : null;
  if (!rec) return null;
  return (
    <div className="record-banner" data-testid="recording">
      <span className="rec-text">● Recording into “{rec.name}”</span>
      <span className="muted-red">Everything you draw is added to this event{compare(s.time, fromStore(rec.start_day, rec.start_ms)) > 0 ? `, as a change on ${fmt(s.time)}` : ''}.</span>
      <button onClick={() => s.set({ recordEventId: null })}>Stop</button>
    </div>
  );
}

export function Section({ title, onAdd, addLabel, addTestId, help, children, testId, extra }: { extra?: React.ReactNode; title: string; onAdd?: () => void; addLabel?: string; addTestId?: string; help?: string; children?: React.ReactNode; testId?: string }) {
  // (starmap-25) A section's explanation is on hover over its heading and its + button, and behind its ?.
  return (
    <section className="section" data-testid={testId}>
      <div className="section-head"><span title={help}>{title}{help && <Help label={`About ${title}`}>{help}</Help>}</span>{extra}{onAdd && <button className="small" onClick={onAdd} title={help ? `${addLabel}: ${help}` : addLabel} data-testid={addTestId}>+ {addLabel ?? 'New'}</button>}</div>
      <div className="section-body">{children}</div>
    </section>
  );
}

/** The lists beside the map. `compact` (the Territory mode of a star map) leaves out the list of worlds and numbers the powers for the number keys. */
export function Outliner({ compact }: { compact?: boolean } = {}) {
  const s = useStore();
  const w = s.world!;
  const [newEntity, setNewEntity] = useState<null | { name: string; type: string }>(null);
  const types = w.all('entity_type');
  const currentSpace = w.get('map_space', s.spaceId);
  const starCfg = starMapSettings(currentSpace);
  const political = powersOf(w);
  const others = w.all('entity').filter((e) => e.type_id !== 'polity' && e.type_id !== 'faction' && e.type_id !== 'body').sort((a, b) => a.name.localeCompare(b.name));
  const createEntity = () => {
    if (!newEntity || !newEntity.name.trim()) return;
    const id = s.execute((wd) => cmd.createEntity(wd, { type_id: newEntity.type, name: newEntity.name }));
    if (id) s.set({ selection: { kind: 'entity', id }, paintValue: newEntity.type === 'polity' || newEntity.type === 'faction' ? id : s.paintValue });
    setNewEntity(null);
  };
  const entityRow = (e: { id: string; name: string; color: string; type_id: string }, n = -1) => (
    <div key={e.id} className={`row ${s.selection?.kind === 'entity' && s.selection.id === e.id ? 'sel' : ''} ${compact && s.paintValue === e.id ? 'painting' : ''}`}
      onClick={() => s.set({ selection: { kind: 'entity', id: e.id }, ...(compact && (e.type_id === 'polity' || e.type_id === 'faction') ? { paintValue: e.id } : {}) })} data-testid="entity-row">
      <span className="swatch" style={{ background: e.color }} />{e.name}
      {compact && n >= 0 && n < 9 && <span className="kbd right" title={`Press ${n + 1} to draw for ${e.name}`}>{n + 1}</span>}
    </div>
  );
  return (
    <aside className="left">
      {!compact && <Section title="Worlds" onAdd={() => s.set({ dialog: 'new-world' })} addLabel="World">
        {w.all('map_space').sort((a, b) => a.sort_order - b.sort_order).map((sp) => (
          <div key={sp.id} className={`row ${sp.id === s.spaceId ? 'sel' : ''}`} onClick={() => s.switchSpace(sp.id)} data-testid="world-row">
            {sp.name}<span className="muted"> · {isStarMap(sp) ? `star map, ${starMapSettings(sp)!.radiusLy} light-years` : `radius ${Math.round((sp.radius_m ?? 0) / 1000).toLocaleString()} km`}</span>
          </div>
        ))}
        {currentSpace && !starCfg && (
          <div className="world-options">
            <label className="check" title="Land, lakes and coastlines from Natural Earth, drawn under the territories">
              <input type="checkbox" data-testid="basemap-toggle" checked={basemapSourceOf(currentSpace) === 'natural-earth'}
                onChange={(e) => s.execute((wd) => cmd.setWorldBasemap(wd, currentSpace.id, e.target.checked ? 'natural-earth' : 'none'))} /> Earth's geography
            </label>
            {basemapSourceOf(currentSpace) === 'natural-earth' && (
              <label className="check" title="Today's country borders as a drawing aid. Never exported.">
                <input type="checkbox" data-testid="reference-borders-toggle" checked={s.referenceBorders} onChange={(e) => s.set({ referenceBorders: e.target.checked })} /> Present-day borders (guide)
              </label>
            )}
            <button className="link" onClick={() => s.set({ dialog: 'data-sources' })} data-testid="data-sources">Data sources and credits</button>
          </div>
        )}
      </Section>}
      <LayersSection />
      <Section title="Countries and factions" onAdd={() => setNewEntity({ name: '', type: 'polity' })} addLabel="New">
        {newEntity && (
          <div className="new-entity">
            <input autoFocus placeholder="Name" value={newEntity.name} onChange={(e) => setNewEntity({ ...newEntity, name: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && createEntity()} data-testid="new-entity-name" />
            <select value={newEntity.type} onChange={(e) => setNewEntity({ ...newEntity, type: e.target.value })}>
              {types.filter((t) => t.id !== 'body').map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <button onClick={createEntity} data-testid="new-entity-create">Create</button>
            <button onClick={() => setNewEntity(null)}>Cancel</button>
          </div>
        )}
        {political.map((e, i) => entityRow(e, i))}
        {!political.length && !newEntity && <div className="muted pad">None yet.</div>}
      </Section>
      {others.length > 0 && <Section title="Characters, cities and others">{others.map((e) => entityRow(e))}</Section>}
      <EventsSection />
    </aside>
  );
}

/** The layers of the world in view: which are shown, and which is drawn on. */
export function LayersSection() {
  const s = useStore();
  const w = s.world!;
  const layers = w.all('layer').filter((l) => l.space_id === s.spaceId).sort((a, b) => a.sort_order - b.sort_order);
  const currentSpace = w.get('map_space', s.spaceId);
  const starCfg = starMapSettings(currentSpace);
  // (D507, starmap-73) The app's own name box: the desktop app has no browser prompt().
  return (
    <Section title="Layers" onAdd={async () => { const name = await s.askText('New layer', 'Name of the new layer (for example "Religion" or "Military control")', '', 'Make it'); if (name?.trim()) { const id = s.execute((wd) => cmd.createLayer(wd, s.spaceId, name.trim())); if (id) s.set({ layerId: id }); } }} addLabel="Layer">
        {layers.map((l) => (
          <div key={l.id} className={`row ${l.id === s.layerId ? 'sel' : ''}`}>
            <input type="checkbox" checked={!!l.visible} title="Show or hide" onChange={(e) => s.execute((wd) => cmd.updateLayer(wd, l.id, { visible: e.target.checked ? 1 : 0 }))} />
            <span onClick={() => s.set({ layerId: l.id })} title="Draw on this layer">{l.name}</span>
            {l.id === s.layerId && <span className="muted"> · drawing here</span>}
          </div>
        ))}
        {layers.filter((l) => l.id === s.layerId && currentSpace && !starCfg && basemapSourceOf(currentSpace) === 'natural-earth').map((l) => (
          <label key={`clip-${l.id}`} className="check layer-option" title="Territory painted over the sea or lakes is not shown there. Untick for sea claims or maritime zones.">
            <input type="checkbox" data-testid="clip-to-land" checked={parseJSON<{ clipToLand?: boolean }>(l.style, {}).clipToLand !== false}
              onChange={(e) => s.execute((wd) => cmd.setLayerClipToLand(wd, l.id, e.target.checked))} /> Territory ends at the coast
          </label>
        ))}
    </Section>
  );
}

/** The events of the project (those the group filter lets through), in order of date. */
export function EventsSection() {
  const s = useStore();
  const w = s.world!;
  const events = w.all('event').filter((e) => e.id !== BASE_EVENT_ID).sort((a, b) => a.start_day - b.start_day || a.start_ms - b.start_ms);
  return (
    <Section title="Events" onAdd={() => s.set({ dialog: 'new-event' })} addLabel="Event">
        {events.filter((e) => eventVisible(w, e.id)).map((e) => (
          <div key={e.id} className={`row ${s.selection?.kind === 'event' && s.selection.id === e.id ? 'sel' : ''} ${e.variant_group && !e.variant_active ? 'dim' : ''}`}
            onClick={() => s.set({ selection: { kind: 'event', id: e.id }, time: fromStore(e.start_day, e.start_ms) })}>
            <span className="date">{fmt(fromStore(e.start_day, e.start_ms), e.precision === 'year' ? 'year' : 'day')}</span> {e.name}
          </div>
        ))}
        {!events.length && <div className="muted pad">No events yet.</div>}
        {events.some((e) => !eventVisible(w, e.id)) && (
          <div className="muted pad" data-testid="events-hidden">{events.filter((e) => !eventVisible(w, e.id)).length} hidden by the group filter · <button className="link" onClick={() => s.set({ eventFilter: null })}>show all</button></div>
        )}
    </Section>
  );
}

export function Inspector() {
  const s = useStore();
  const sel = s.selection;
  return (
    <aside className="right">
      {!sel && <QuickStart />}
      {sel?.kind === 'entity' && <EntityPanel id={sel.id} />}
      {sel?.kind === 'event' && <EventPanel id={sel.id} />}
      {sel?.kind === 'point' && <PointPanel lon={sel.lon} lat={sel.lat} />}
    </aside>
  );
}

export function QuickStart() {
  return (
    <div className="panel">
      <h3>Getting started</h3>
      {/* (D508, history-14) A star map's own first steps: its stars, then who holds them. */}
      <ol className="steps">
        <li>On <b>Stars</b>: <b>Add star</b> (A) for stars of your own, or keep those the map was made with; <b>Route</b> (L) joins two.</li>
        <li>On <b>Territory</b>: create a power under <b>Countries and factions</b> (+ New).</li>
        <li>Pick the <b>Territory brush</b> (B), choose the power, and draw round its stars.</li>
        <li>Add an <b>event</b>, move the red playhead on the timeline, and draw again: the realms now change at that date.</li>
      </ol>
      <p className="muted">Everything is saved as you go. {keyWords('Undo with Ctrl+Z.')} Use <b>Versions</b> to keep named restore points.</p>
    </div>
  );
}

export function EntityPanel({ id }: { id: string }) {
  const s = useStore();
  const w = s.world!;
  const e = w.get('entity', id);
  const [name, setName] = useState(e?.name ?? '');
  const [notes, setNotes] = useState(e?.notes ?? '');
  useEffect(() => { setName(e?.name ?? ''); setNotes(e?.notes ?? ''); }, [id, e?.name, e?.notes]);
  if (!e) return null;
  const space = w.get('map_space', s.spaceId);
  const radius = space?.radius_m ?? 6371000;
  const areaText = (sr: number) => (isStarMap(space)
    ? `about ${Math.round(steradiansToSquareLy(sr)).toLocaleString()} square light-years on the map`
    : `${Math.round(sr * (radius / 1000) ** 2).toLocaleString()} km²`);
  let areaSr = 0, parcels = 0;
  if (s.layerId) {
    const arr = w.arrangement(s.spaceId);
    for (const [f, st] of s.engine!.partitionState(s.spaceId, s.layerId, s.time)) if (st.value === id) { areaSr += arr.faceArea(f); parcels++; }
  }
  const changes = w.all('effect').filter((f) => parseJSON<Resolution>(f.resolution, { set: [] }).set.some(([, v]) => v === id));
  return (
    <div className="panel" data-testid="entity-panel">
      <h3><span className="swatch big" style={{ background: e.color }} /> {e.name}</h3>
      <label>Name<input value={name} onChange={(ev) => setName(ev.target.value)} onBlur={() => settled(name) && name.trim() && name !== e.name && s.execute((wd) => cmd.updateEntity(wd, id, { name: name.trim() }))} data-keep="" /></label>
      <label>Colour<input type="color" value={e.color} onChange={(ev) => s.execute((wd) => cmd.updateEntity(wd, id, { color: ev.target.value }))} /></label>
      <label>Type<select value={e.type_id} onChange={(ev) => s.execute((wd) => cmd.updateEntity(wd, id, { type_id: ev.target.value }))}>{w.all('entity_type').map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
      <label>Notes<textarea rows={5} value={notes} onChange={(ev) => setNotes(ev.target.value)} onBlur={() => notes !== e.notes && s.execute((wd) => cmd.updateEntity(wd, id, { notes }))} data-keep="" /></label>
      <div className="stat">On {fmt(s.time)}: {parcels ? areaText(areaSr) : 'no territory'} </div>
      {(e.type_id === 'polity' || e.type_id === 'faction') && <button onClick={() => s.set({ paintValue: id, tool: 'lasso' })}>Draw territory for {e.name}</button>}
      <h4>Territorial changes</h4>
      {[...new Set(changes.map((f) => f.event_id))].map((eid) => w.get('event', eid)).filter((ev) => !!ev).sort((a, b) => a!.start_day - b!.start_day || a!.start_ms - b!.start_ms).map((ev) => (
        <div key={ev!.id} className="row" onClick={() => s.set({ selection: { kind: 'event', id: ev!.id }, time: ev!.id === BASE_EVENT_ID ? s.time : fromStore(ev!.start_day, ev!.start_ms) })}>
          {ev!.id === BASE_EVENT_ID ? 'Base world (from the beginning)' : <><span className="date">{fmt(fromStore(ev!.start_day, ev!.start_ms))}</span> {ev!.name}</>}
        </div>
      ))}
      {!changes.length && <div className="muted">None yet.</div>}
      <button className="danger" onClick={() => deleteNow(e.name, (wd) => cmd.deleteEntity(wd, id))} title="Events that refer to it are flagged in History Health; Undo brings it back">Delete</button>
    </div>
  );
}

function describeEffect(s: ReturnType<typeof useStore>, f: EffectRow): string {
  const w = s.world!;
  const name = (v: string | null) => (v ? w.get('entity', v)?.name ?? '(deleted)' : 'nobody');
  if (f.kind === 'annex') {
    const i = parseJSON<{ from: string; to: string }>(f.intent, { from: '', to: '' });
    return `${name(i.to)} annexes everything ${name(i.from)} holds`;
  }
  const layer = f.layer_id ? w.get('layer', f.layer_id)?.name : '';
  const when = f.at_day !== null ? ` (at ${fmt(fromStore(f.at_day, f.at_ms ?? 0), 'minute')})` : '';
  if (f.kind === 'claim') {
    // Who holds, occupies or disputes which stars; later entries for the same stars replace earlier ones.
    const res = parseJSON<Partial<ClaimResolution>>(f.resolution, {});
    const last = new Map<string, { stars: string[]; slot: string; value: string | null }>();
    for (const [stars, slot, value] of Array.isArray(res.stars) ? res.stars : []) for (const id of stars) {
      for (const g of last.values()) if (g.slot === slot) g.stars = g.stars.filter((x) => x !== id);
      const key = `${slot}|${value ?? ''}`;
      const g = last.get(key) ?? { stars: [], slot, value };
      g.stars.push(id);
      last.set(key, g);
    }
    const stars = (ids: string[]) => (ids.length === 1 ? w.get('star', ids[0])?.name ?? '1 star' : `${ids.length} stars`);
    const parts = [...last.values()].filter((g) => g.stars.length).map((g) => (
      g.slot === 'owner' ? `${stars(g.stars)} → ${name(g.value)}`
        : g.slot === 'occupier' ? (g.value ? `${stars(g.stars)} occupied by ${name(g.value)}` : `occupation of ${stars(g.stars)} ends`)
        : g.slot === 'rival' ? (g.value ? `${stars(g.stars)} disputed by ${name(g.value)}` : `dispute over ${stars(g.stars)} ends`)
        : g.value ? `${stars(g.stars)} in the sphere of ${name(g.value)}` : `${stars(g.stars)} leave every sphere`));
    for (const [power, reach] of Array.isArray(res.reach) ? res.reach : []) {
      parts.push(reach === null ? `the reach of ${name(power)} returns to its usual value` : `the reach of ${name(power)} becomes ${Number(reach.toFixed(2))} light-years`);
    }
    return `${layer}: ${parts.join('; ') || 'nothing'}${when}`;
  }
  const res = parseJSON<Resolution>(f.resolution, { set: [] });
  const arr = f.space_id ? w.arrangements.get(f.space_id) : undefined;
  const parts = res.set.map(([faces, v]) => {
    const n = arr ? leafDescendants(arr, faces).size : faces.length;
    return `${n} parcel${n === 1 ? '' : 's'} → ${name(v)}`;
  });
  return `${layer}: ${parts.join('; ')}${when}`;
}

export function EventPanel({ id, extra }: { id: string; extra?: React.ReactNode }) {
  const s = useStore();
  const w = s.world!;
  const e = w.get('event', id);
  const [name, setName] = useState(e?.name ?? '');
  const [desc, setDesc] = useState(e?.description ?? '');
  const [annexFrom, setAnnexFrom] = useState('');
  const [annexTo, setAnnexTo] = useState('');
  const [allEffects, setAllEffects] = useState(false);
  useEffect(() => { setName(e?.name ?? ''); setDesc(e?.description ?? ''); }, [id, e?.name, e?.description]);
  useEffect(() => setAllEffects(false), [id]);
  if (!e) return null;
  const base = id === BASE_EVENT_ID;
  const effects = w.all('effect').filter((f) => f.event_id === id).sort((a, b) => a.ordinal - b.ordinal);
  const start = fromStore(e.start_day, e.start_ms);
  const end = e.end_day !== null ? fromStore(e.end_day, e.end_ms ?? 0) : null;
  const variants = e.variant_group ? w.all('event').filter((x) => x.variant_group === e.variant_group) : [];
  const owners = w.all('entity').filter((x) => x.type_id === 'polity' || x.type_id === 'faction');
  const setTransition = (f: EffectRow, style: string) => {
    let spec: TransitionSpec | null = null;
    if (style === 'advance') {
      const old = parseJSON<TransitionSpec | null>(f.transition, null);
      spec = { style: 'advance', origin: old?.origin ?? regionCentre(s, f), easing: 'smooth' };
    } else if (style === 'fade') spec = { style: 'fade' };
    s.execute((wd) => cmd.setEffectTransition(wd, f.id, spec));
  };
  return (
    <div className="panel" data-testid="event-panel">
      {base ? <h3>Base world</h3> : <h3 className="name-head" title="Click to rename"><input value={name} onChange={(ev) => setName(ev.target.value)} onBlur={() => settled(name) && name.trim() && name !== e.name && s.execute((wd) => cmd.updateEvent(wd, id, { name: name.trim() }))} data-keep="" /></h3>}
      {!base && <>
        <label>Type<select value={e.type_id} onChange={(ev) => s.execute((wd) => cmd.updateEvent(wd, id, { type_id: ev.target.value }))}>{w.all('event_type').filter((t) => t.id !== 'base').map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        <label>Starts<DateField value={start} onChange={(t) => t && s.execute((wd) => cmd.updateEvent(wd, id, { start: t }))} testId="event-panel-start" /></label>
        <label>Ends<DateField value={end} allowEmpty placeholder="(instantaneous)" onChange={(t) => s.execute((wd) => cmd.updateEvent(wd, id, { end: t }))} testId="event-panel-end" /></label>
        <label>Description<textarea rows={4} value={desc} onChange={(ev) => setDesc(ev.target.value)} onBlur={() => desc !== e.description && s.execute((wd) => cmd.updateEvent(wd, id, { description: desc }))} data-keep="" /></label>
        <h4>Groups</h4>
        <GroupChecks eventId={id} />
        <div className="buttons">
          {s.recordEventId === id
            ? <button onClick={() => s.set({ recordEventId: null })}>Stop recording</button>
            : <button onClick={() => s.set({ recordEventId: id, time: compare(s.time, start) < 0 ? start : s.time, tool: s.tool === 'select' ? (s.onStarMap ? 'claim' : 'lasso') : s.tool })} title="Every territory you draw goes into this event, without asking" data-testid="record-event">Record into this event</button>}
          <button onClick={() => s.setTime(start)}>Go to start</button>
          {end && <button onClick={() => s.setTime(end)}>Go to end</button>}
        </div>
      </>}
      {!base && extra}
      <h4>Changes</h4>
      {effects.length > 8 && !allEffects && <div className="muted" data-testid="effects-folded">{effects.length} dated changes, one after another. <button className="link" onClick={() => setAllEffects(true)}>Show them all</button></div>}
      {(effects.length > 8 && !allEffects ? [] : effects).map((f) => (
        <div key={f.id} className="effect">
          <div>{describeEffect(s, f)}</div>
          {!base && f.layer_id && (
            <div className="effect-tools">
              {f.kind !== 'claim' && <label className="inline">Animation
                <select value={parseJSON<TransitionSpec | null>(f.transition, null)?.style ?? 'instant'} onChange={(ev) => setTransition(f, ev.target.value)} disabled={!end} title={end ? '' : 'Give the event an end date to animate its changes'} data-testid="transition-style">
                  <option value="instant">Instant</option>
                  <option value="advance">Advancing front</option>
                  <option value="fade">Fade</option>
                </select>
              </label>}
              <button className="small danger" onClick={() => s.execute((wd) => cmd.deleteEffect(wd, f.id))}>Remove</button>
            </div>
          )}
        </div>
      ))}
      {!effects.length && <div className="muted">No changes yet. Use “Record into this event” and draw on the map.</div>}
      {/* (starmap-39) Precedence, Annexation and Alternative versions, seldom used, under More at the bottom. */}
      {!base && <details className="more-fold" data-testid="event-more"><summary>More: precedence, annexation, alternative versions</summary>
        <label title="When two events change the same place at the same instant, the higher number wins">Wins over other changes at the same moment<NumberField value={e.precedence} step={1} onCommit={(n) => s.execute((wd) => cmd.updateEvent(wd, id, { precedence: Math.round(n) }))} /></label>
      {owners.length >= 2 && (
        <div className="annex">
          <h4>Take over everything another power holds</h4>
          <select value={annexTo} onChange={(ev) => setAnnexTo(ev.target.value)}><option value="">Who takes over…</option>{owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
          <select value={annexFrom} onChange={(ev) => setAnnexFrom(ev.target.value)}><option value="">…everything held by</option>{owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
          <button disabled={!annexFrom || !annexTo || annexFrom === annexTo} onClick={() => s.execute((wd, en) => cmd.annex(wd, en, { spaceId: s.spaceId, layerId: s.layerId, eventId: id, from: annexFrom, to: annexTo }))}>Add annexation</button>
        </div>
      )}
        <h4>Alternative versions</h4>
        {variants.map((v) => (
          <div key={v.id} className={`row ${v.id === id ? 'sel' : ''}`}>
            <span onClick={() => s.set({ selection: { kind: 'event', id: v.id } })}>{v.name}</span>
            {v.variant_active ? <span className="muted"> · active</span> : <button className="small" onClick={() => s.execute((wd) => cmd.activateVariant(wd, v.id))}>Use this version</button>}
          </div>
        ))}
        <button onClick={async () => { const n = await s.askText('Alternative version', 'Name of the alternative version', `${e.name} (alternative)`, 'Create'); if (n?.trim()) { const nid = s.execute((wd) => cmd.createVariant(wd, id, n.trim())); if (nid) s.set({ selection: { kind: 'event', id: nid } }); } }}>Create alternative version</button>
      </details>}
      {!base && <button className="danger" onClick={() => deleteNow(e.name, (wd) => cmd.deleteEvent(wd, id), () => { if (store.recordEventId === id) store.set({ recordEventId: null }); })} title="The event and its changes go; Undo brings them back" data-testid="event-delete">Delete event</button>}
    </div>
  );
}

function regionCentre(s: ReturnType<typeof useStore>, f: EffectRow): [number, number] {
  const w = s.world!;
  if (!f.space_id) return [0, 0];
  const arr = w.arrangement(f.space_id);
  const res = parseJSON<Resolution>(f.resolution, { set: [] });
  let x = 0, y = 0, z = 0;
  for (const [faces] of res.set) for (const leaf of leafDescendants(arr, faces)) for (const cyc of arr.faceCycles(leaf)) for (const vid of cyc) {
    const v = arr.v(vid); x += v[0]; y += v[1]; z += v[2];
  }
  const n = Math.hypot(x, y, z) || 1;
  return [Math.atan2(y, x) * 180 / Math.PI, Math.asin(z / n) * 180 / Math.PI];
}

function PointPanel({ lon, lat }: { lon: number; lat: number }) {
  const s = useStore();
  const w = s.world!;
  if (!s.layerId) return null;
  const p = lonLatToVec(lon, lat);
  const value = s.engine!.valueAtPoint(s.spaceId, s.layerId, p, s.time);
  const face = w.arrangement(s.spaceId).locate(p);
  const a = s.engine!.latest(s.spaceId, s.layerId, face, s.time);
  const ev = a ? w.get('event', a.eventId) : null;
  const next = s.engine!.nextChange(s.spaceId, s.layerId, [face], s.time);
  const owner = value ? w.get('entity', value) : null;
  const starCfg = starMapSettings(w.get('map_space', s.spaceId));
  const [px, py] = starCfg ? lonLatToPlane(lon, lat) : [0, 0];
  const scene = s.scene;
  const star = starCfg ? nearestStar(shownStars(scene, starCfg), px, py, Infinity) : null;
  const away = star ? Math.hypot(star.x - px, star.y - py) : 0;
  return (
    <div className="panel" data-testid="point-panel">
      <h3>Place</h3>
      {starCfg ? <>
        <div className="muted">{Math.hypot(px, py).toFixed(2)} light-years from {scene.centre ? scene.centre.name : 'the centre of the map'} on the map{star && away < 0.05 && Math.abs(star.distance - Math.hypot(px, py)) >= 0.05 ? `; ${star.distance.toFixed(1)} in space` : ''}</div>
        {star && (
          <div className="stat column" data-testid="point-star">
            <div>{away < 0.05 ? 'Star: ' : 'Nearest star: '}<b>{star.name}</b>{star.designation && <span className="muted"> ({star.designation})</span>}</div>
            {away >= 0.05 && <div>{away.toFixed(2)} light-years from here on the map</div>}
            <button className="link" onClick={() => { s.setStarMode('stars'); s.selectStars([star.id]); }} data-testid="point-open-star">Open {star.name} in Stars mode</button>
          </div>
        )}
      </> : <div className="muted">{lat.toFixed(4)}°, {lon.toFixed(4)}°</div>}
      <div className="stat" data-testid="point-owner">
        On {fmt(s.time, 'minute')}: {owner ? <><span className="swatch" style={{ background: owner.color }} /> <b>{owner.name}</b></> : <b>nobody</b>}
      </div>
      {ev && <div>Since {ev.id === BASE_EVENT_ID ? 'the base world' : <>{fmt(a!.t, 'day')} (<a onClick={() => s.set({ selection: { kind: 'event', id: ev.id } })}>{ev.name}</a>)</>}</div>}
      <div>{next ? <>Until {fmt(next, 'day')}</> : 'No later change recorded'}</div>
      {owner && <button onClick={() => s.set({ selection: { kind: 'entity', id: owner.id } })}>Open {owner.name}</button>}
    </div>
  );
}


export function formatNegInf(t: Instant) { return compare(t, NEG_INF) === 0 ? 'the beginning' : fmt(t); }
export { formatYear };
