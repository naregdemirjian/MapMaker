// The workspace of a star map: modes across the top (in the top bar), the mode's tools down a rail
// on the left, lists beside them, the tool's options above the map and a hint bar below it, one
// inspector on the right and time along the bottom. Planets keep their own, older screen.
import { useEffect, useRef, useState } from 'react';
import { useStore, store, NO_STAR_FILTER, type StarFilter } from '../store.ts';
import { TopBar, NumberField } from '../components/Panels.tsx';
import { MapView } from '../components/MapView.tsx';
import { Timeline } from '../components/Timeline.tsx';
import { starMapSettings, STAR_MAP_MIN_RADIUS_LY, STAR_MAP_MAX_RADIUS_LY } from '../../world-model/star-map.ts';
import { STAR_CLASSES, STAR_CLASS_SHORT, STAR_RANKS, STAR_VISIBILITY, starDistance, type Star, type StarClass } from '../../world-model/stars.ts';
import { STAR_COLOURS, shownStars } from '../../render-engine/stars.ts';
import { STAR_TOOLS, filterStars, filterIsOn, newGroup } from './tools.ts';
import { StarInspector, StyleInspector } from './StarInspector.tsx';
import { Palette } from './StarMenus.tsx';
import { TERRITORY_TOOLS } from './territory.ts';
import { TerritoryLists, TerritoryOptions, TerritoryInspector } from './Territory.tsx';
import { parseJSON } from '../../temporal-engine/engine.ts';
import * as cmd from '../../domain/commands.ts';

export function StarWorkspace() {
  const s = useStore();
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); store.set({ palette: !store.palette }); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  return (
    <>
      <TopBar />
      {s.starMode !== 'style' && <ToolRail />}
      {s.starMode === 'stars' ? <StarLists /> : s.starMode === 'territory' ? <TerritoryLists /> : <StyleLists />}
      <main className="center">
        <ToolOptions />
        <MapView />
        <HintBar />
      </main>
      {s.starMode === 'stars' ? <StarInspector /> : s.starMode === 'territory' ? <TerritoryInspector /> : <StyleInspector />}
      <footer className="bottom"><Timeline /></footer>
      {s.palette && <Palette />}
    </>
  );
}

/** The tools of the current mode, one under another, each with its one-letter key. */
function ToolRail() {
  const s = useStore();
  const tools = s.starMode === 'stars' ? STAR_TOOLS : s.starMode === 'territory' ? TERRITORY_TOOLS : [];
  const current = s.starMode === 'stars' ? s.starTool : s.tool;
  return (
    <nav className="rail" data-testid="tool-rail">
      {tools.map((t) => (
        <button key={t.id} className={current === t.id ? 'on' : ''} title={`${t.name} (${t.key})\n${t.hint}`}
          onClick={() => (s.starMode === 'stars' ? s.set({ starTool: t.id as typeof s.starTool, laneFrom: null, measure: [] }) : s.set({ tool: t.id as typeof s.tool, treatyDraft: [], measure: [] }))}
          data-testid={s.starMode === 'stars' ? `star-tool-${t.id}` : `tool-${t.id}`}>
          <span className="icon">{t.icon}</span><span className="name">{t.name}</span><span className="kbd">{t.key}</span>
        </button>
      ))}
    </nav>
  );
}

/** The settings of the tool in hand, in a strip above the map. */
function ToolOptions() {
  const s = useStore();
  const w = s.world!;
  const scene = s.scene;
  const cfg = starMapSettings(w.get('map_space', s.spaceId))!;
  if (s.starMode === 'territory') return <TerritoryOptions />;
  if (s.starMode === 'style') return <div className="toolbar options" data-testid="tool-options"><span className="muted">How this map is drawn, here and in every shot and export.</span></div>;
  const sel = s.starIds;
  const locked = sel.filter((id) => scene.byId.get(id)?.locked).length;
  const t = s.starTool;
  const end = (i: number) => { const m = s.measure[i]; if (!m) return null; if ('starId' in m) { const st = scene.byId.get(m.starId); return st ? { x: st.x, y: st.y, star: st as Star | null, name: st.name } : null; } return { x: m.x, y: m.y, star: null as Star | null, name: 'a place' }; };
  const a = end(0), b = end(1);
  return (
    <div className="toolbar options" data-testid="tool-options">
      <b className="tool-name">{STAR_TOOLS.find((x) => x.id === t)!.name}</b>
      {t === 'select' && <>
        <label className="inline" title="Hold Shift and drag across the map to select every star inside">Shift+drag selects with a
          <span className="seg">
            <button className={s.selectShape === 'box' ? 'on' : ''} onClick={() => s.set({ selectShape: 'box' })} data-testid="select-box">Box</button>
            <button className={s.selectShape === 'lasso' ? 'on' : ''} onClick={() => s.set({ selectShape: 'lasso' })} data-testid="select-lasso">Lasso</button>
          </span>
        </label>
        <label className="check inline" title="Hidden stars are not on the finished map. Here they are drawn as faint dashed rings, so you can find them and bring them back.">
          <input type="checkbox" checked={s.showHiddenStars} onChange={(e) => s.set({ showHiddenStars: e.target.checked })} data-testid="show-hidden" /> Show hidden stars as ghosts
        </label>
      </>}
      {t === 'add' && <>
        <label className="inline">Type
          <select value={s.newStar.cls} onChange={(e) => s.set({ newStar: { ...s.newStar, cls: e.target.value as StarClass } })} data-testid="new-star-type">
            {STAR_CLASSES.map((c) => <option key={c} value={c}>{STAR_CLASS_SHORT[c]}</option>)}
          </select>
        </label>
        <label className="inline" title="How far above (+) or below (−) the map's plane the new star is, in light-years">Height
          <NumberField value={s.newStar.height} step={0.5} min={-cfg.radiusLy} max={cfg.radiusLy} onCommit={(n) => s.set({ newStar: { ...s.newStar, height: n } })} testId="new-star-height" /> ly
        </label>
        <label className="inline">Name
          <select value={s.newStar.naming} onChange={(e) => s.set({ newStar: { ...s.newStar, naming: e.target.value as 'invented' | 'plain' } })} data-testid="new-star-naming">
            <option value="invented">An invented name</option>
            <option value="plain">"New star 1", "New star 2"…</option>
          </select>
        </label>
        <button onClick={() => s.set({ dialog: 'add-stars' })} title="Make many stars at once, or add the real stars" data-testid="open-add-stars">Many at once…</button>
      </>}
      {t === 'move' && (locked > 0
        ? <span>{locked === 1 ? 'The selected star is' : `${locked} of the selected stars are`} locked in place. <button className="small" onClick={() => s.execute((wd) => cmd.updateStars(wd, sel.filter((id) => scene.byId.get(id)?.locked), { locked: false }))} data-testid="unlock-selected">Unlock</button></span>
        : <span className="muted">{sel.length > 1 ? `Drag any of the ${sel.length} selected stars to move them together.` : 'Drag a star to move it. Its height is set in the panel on the right.'}</span>)}
      {t === 'group' && <>
        <label className="inline">Paint stars into
          <select value={s.brushGroupId ?? ''} onChange={(e) => s.set({ brushGroupId: e.target.value || null })} data-testid="brush-group">
            <option value="">{scene.groups.length ? 'Choose a group…' : 'A new group (made when you paint)'}</option>
            {scene.groups.map((g) => <option key={g.id} value={g.id}>{g.name} ({g.members.size})</option>)}
          </select>
        </label>
        {s.brushGroupId && scene.groupById.get(s.brushGroupId) && <span className="swatch big" style={{ background: scene.groupById.get(s.brushGroupId)!.color }} />}
        <button onClick={() => newGroup()} data-testid="brush-new-group">+ New group</button>
      </>}
      {t === 'lane' && <span className="muted">{s.laneFrom && scene.byId.get(s.laneFrom) ? <>From <b>{scene.byId.get(s.laneFrom)!.name}</b>: click the star the lane leads to (Esc cancels).</> : `${cfg.lanes.length} ${cfg.lanes.length === 1 ? 'lane' : 'lanes'} on this map.`}</span>}
      {t === 'measure' && (a && b
        ? <span data-testid="measure-result">{a.name} to {b.name}: {a.star && b.star ? <><b>{starDistance(a.star, b.star).toFixed(2)} light-years</b> in space · </> : null}{Math.hypot(a.x - b.x, a.y - b.y).toFixed(2)} light-years on the map <button className="small" onClick={() => s.set({ measure: [] })}>Clear</button></span>
        : <span className="muted">{a ? `From ${a.name}: click where to measure to.` : 'Click a star or a place to measure from.'}</span>)}
      <span className="spacer" />
      {sel.length > 0 && <span className="chip" data-testid="selection-count">{sel.length} {sel.length === 1 ? 'star' : 'stars'} selected <button className="x" title="Clear the selection (Esc)" onClick={() => s.set({ selection: null })}>×</button></span>}
    </div>
  );
}

/** What the tool in hand expects next, and the last change with Undo in reach. */
function HintBar() {
  const s = useStore();
  const hint = s.starMode === 'stars' ? STAR_TOOLS.find((t) => t.id === s.starTool)!.hint
    : s.starMode === 'territory' ? (TERRITORY_TOOLS.find((t) => t.id === s.tool) ?? TERRITORY_TOOLS[0]).hint
    : 'Drag to move the map, wheel to zoom. Nothing on the map can be changed by accident in this mode.';
  return (
    <div className="hintbar" data-testid="hintbar">
      <span className="hint" data-testid="hint">{hint}</span>
      {s.journal.undoLabel && <span className="last" data-testid="last-change">Last change: {s.journal.undoLabel} <button className="small" onClick={() => s.undo()} data-testid="hint-undo">Undo</button></span>}
    </div>
  );
}

/** A long list drawn a screenful at a time, so thousands of rows cost no more than thirty. */
function VirtualList<T>({ items, rowHeight, render, keyOf, scrollTo, testId }: { items: T[]; rowHeight: number; render: (item: T, index: number) => React.ReactNode; keyOf: (item: T) => string; scrollTo?: number; testId?: string }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [top, setTop] = useState(0);
  const [height, setHeight] = useState(400);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeight(el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    // Bring a row into view when asked (a star selected on the map shows itself in the list).
    const el = ref.current;
    if (!el || scrollTo === undefined || scrollTo < 0) return;
    const y = scrollTo * rowHeight;
    if (y < el.scrollTop || y + rowHeight > el.scrollTop + el.clientHeight) el.scrollTop = Math.max(0, y - el.clientHeight / 2);
  }, [scrollTo, rowHeight]);
  const first = Math.max(0, Math.floor(top / rowHeight) - 6);
  const last = Math.min(items.length, Math.ceil((top + height) / rowHeight) + 6);
  return (
    <div className="vlist" ref={ref} onScroll={(e) => setTop(e.currentTarget.scrollTop)} data-testid={testId}>
      <div style={{ height: items.length * rowHeight, position: 'relative' }}>
        {items.slice(first, last).map((it, i) => (
          <div key={keyOf(it)} style={{ position: 'absolute', top: (first + i) * rowHeight, height: rowHeight, left: 0, right: 0 }}>{render(it, first + i)}</div>
        ))}
      </div>
    </div>
  );
}

const pick = <T extends string | number>(v: string, numeric: boolean): 'any' | T => (v === 'any' ? 'any' : (numeric ? Number(v) : v) as T);

/** The lists of Stars mode: every star (searched and filtered), the groups, and the lanes. */
function StarLists() {
  const s = useStore();
  const scene = s.scene;
  const cfg = starMapSettings(s.world!.get('map_space', s.spaceId))!;
  const tab = s.starList;
  return (
    <aside className="left star-lists" data-testid="star-lists">
      <div className="tabs">
        <button className={tab === 'stars' ? 'on' : ''} onClick={() => s.set({ starList: 'stars' })} data-testid="list-stars">Stars <span className="count">{scene.stars.length.toLocaleString()}</span></button>
        <button className={tab === 'groups' ? 'on' : ''} onClick={() => s.set({ starList: 'groups' })} data-testid="list-groups">Groups <span className="count">{scene.groups.length}</span></button>
        <button className={tab === 'lanes' ? 'on' : ''} onClick={() => s.set({ starList: 'lanes' })} data-testid="list-lanes">Lanes <span className="count">{cfg.lanes.length}</span></button>
      </div>
      {tab === 'stars' && <StarList />}
      {tab === 'groups' && (
        <div className="list-body">
          <div className="list-actions"><button onClick={() => newGroup(s.starIds)} data-testid="new-group">+ Group{s.starIds.length ? ` of the ${s.starIds.length} selected` : ''}</button></div>
          {scene.groups.map((g) => (
            <div key={g.id} className={`row ${s.selection?.kind === 'starGroup' && s.selection.id === g.id ? 'sel' : ''}`} onClick={() => s.set({ selection: { kind: 'starGroup', id: g.id }, brushGroupId: g.id })} data-testid="group-row">
              <input type="checkbox" checked={g.visible} title="Show or hide this group's marks on the map" onClick={(e) => e.stopPropagation()} onChange={(e) => s.execute((w) => cmd.updateStarGroup(w, g.id, { visible: e.target.checked }))} />
              <span className="swatch" style={{ background: g.color }} />{g.name}<span className="muted right">{g.members.size}</span>
            </div>
          ))}
          {!scene.groups.length && <div className="muted pad">No groups yet. A group is any set of stars you want to handle together: a sector, an alliance, the stars of one story. Select some stars and press + Group, or paint them with the Group brush (G).</div>}
        </div>
      )}
      {tab === 'lanes' && (
        <div className="list-body">
          {cfg.lanes.map(([ia, ib]) => {
            const a = scene.byId.get(ia), b = scene.byId.get(ib);
            if (!a || !b) return null;
            return (
              <div key={`${ia}|${ib}`} className="row nowrap" onClick={() => s.selectStars([ia, ib])} data-testid="lane-row">
                <span className="grow ellipsis" title={`${a.name} — ${b.name}`}>{a.name} — {b.name}</span><span className="muted">{starDistance(a, b).toFixed(1)} ly</span>
                <button className="small" title="Remove this lane" onClick={(e) => { e.stopPropagation(); s.execute((w) => cmd.toggleStarLane(w, s.spaceId, ia, ib)); }}>Remove</button>
              </div>
            );
          })}
          {!cfg.lanes.length && <div className="muted pad">No lanes yet. Pick the Lane tool (L), click a star, then the star it leads to.</div>}
        </div>
      )}
    </aside>
  );
}

function StarList() {
  const s = useStore();
  const scene = s.scene;
  const f = s.starFilter;
  const [open, setOpen] = useState(false);
  const anchor = useRef<string | null>(null);
  const list = filterStars(scene, f);
  const selected = new Set(s.starIds);
  const set = (patch: Partial<StarFilter>) => s.set({ starFilter: { ...f, ...patch } });
  const classes = STAR_CLASSES.filter((c) => scene.stars.some((x) => x.cls === c));
  const on = filterIsOn(f);
  const single = s.starIds.length === 1 ? list.findIndex((x) => x.id === s.starIds[0]) : -1;
  const click = (star: Star, index: number, e: React.MouseEvent) => {
    if (e.shiftKey && anchor.current) {
      const from = list.findIndex((x) => x.id === anchor.current);
      if (from >= 0) { s.selectStars(list.slice(Math.min(from, index), Math.max(from, index) + 1).map((x) => x.id), e.ctrlKey || e.metaKey ? 'add' : 'replace'); return; }
    }
    anchor.current = star.id;
    s.selectStars([star.id], e.ctrlKey || e.metaKey ? 'toggle' : 'replace');
  };
  return (
    <>
      <div className="list-search">
        <input value={f.text} placeholder="Search stars by any of their names" onChange={(e) => set({ text: e.target.value })} data-testid="star-search" />
        <button className={on && !f.text.trim() || open ? 'on' : ''} title="Narrow the list by rank, visibility, type, group or origin" onClick={() => setOpen(!open)} data-testid="star-filters-toggle">Filter</button>
      </div>
      {open && (
        <div className="filters" data-testid="star-filters">
          <label>Rank<select value={String(f.rank)} onChange={(e) => set({ rank: pick<0 | 1 | 2>(e.target.value, true) })} data-testid="filter-rank"><option value="any">Any</option>{STAR_RANKS.map((r, i) => <option key={r} value={i}>{r}</option>)}</select></label>
          <label>Shown as<select value={String(f.visibility)} onChange={(e) => set({ visibility: pick<0 | 1 | 2>(e.target.value, true) })} data-testid="filter-visibility"><option value="any">Any</option>{STAR_VISIBILITY.map((r, i) => <option key={r} value={i}>{r}</option>)}</select></label>
          <label>Type<select value={f.cls} onChange={(e) => set({ cls: pick<StarClass>(e.target.value, false) })} data-testid="filter-type"><option value="any">Any</option>{classes.map((c) => <option key={c} value={c}>{STAR_CLASS_SHORT[c]}</option>)}</select></label>
          <label>Group<select value={f.group} onChange={(e) => set({ group: e.target.value })} data-testid="filter-group"><option value="any">Any</option><option value="none">In no group</option>{scene.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
          <label>Origin<select value={f.source} onChange={(e) => set({ source: e.target.value as StarFilter['source'] })} data-testid="filter-source"><option value="any">Any</option><option value="real">Real stars</option><option value="gen">Generated</option><option value="own">Made by hand</option></select></label>
        </div>
      )}
      <div className="list-count">
        <span data-testid="star-count">{on ? `${list.length.toLocaleString()} of ${scene.stars.length.toLocaleString()}` : `${scene.stars.length.toLocaleString()} ${scene.stars.length === 1 ? 'star' : 'stars'}`}</span>
        {on && <button className="link" onClick={() => s.set({ starFilter: NO_STAR_FILTER })} data-testid="star-filter-clear">Clear</button>}
        <span className="spacer" />
        <button className="small" disabled={!list.length} title="Select every star in this list (Ctrl+A)" onClick={() => s.selectStars(list.map((x) => x.id))} data-testid="star-select-all">Select all</button>
      </div>
      <VirtualList items={list} rowHeight={26} keyOf={(x) => x.id} scrollTo={single} testId="star-list" render={(star, i) => (
        <div className={`row star-row ${selected.has(star.id) ? 'sel' : ''} ${star.visibility === 2 ? 'hidden-star' : star.visibility === 1 ? 'dim' : ''}`} onClick={(e) => click(star, i, e)} onDoubleClick={() => s.centreOn(star, 1.5)} title="Click to select; double-click to bring it to the middle of the map" data-testid="star-row">
          <span className="dot" style={{ background: STAR_COLOURS[star.cls] }} />
          <span className="grow name">{star.name}</span>
          {star.rank > 0 && <span className="mark" title={STAR_RANKS[star.rank]}>{star.rank === 2 ? '★' : '◆'}</span>}
          {star.visibility > 0 && <span className="mark" title={STAR_VISIBILITY[star.visibility]}>{star.visibility === 2 ? '⦸' : '◌'}</span>}
          {(scene.groupsOf.get(star.id) ?? []).slice(0, 3).map((g) => <span key={g.id} className="pip" style={{ background: g.color }} title={g.name} />)}
          <span className="muted dist">{star.distance.toFixed(1)}</span>
        </div>
      )} />
      {!scene.stars.length && (
        <div className="muted pad">This map has no stars yet. Pick the <b>Add star</b> tool (A) and click the map, or make many at once.
          <div className="buttons"><button onClick={() => s.set({ dialog: 'add-stars' })} data-testid="empty-add-stars">Generate or add stars…</button></div>
        </div>
      )}
      {scene.stars.length > 0 && !list.length && <div className="muted pad">No star matches. <button className="link" onClick={() => s.set({ starFilter: NO_STAR_FILTER })}>Clear the search</button></div>}
    </>
  );
}

/** Choices for hiding faint stars (by absolute magnitude; the Sun is 4.85). */
const STAR_LIMITS: Array<{ value: number | null; name: string }> = [
  { value: null, name: 'Every star' },
  { value: 12, name: 'Without the faintest dwarfs' },
  { value: 9, name: 'Brighter stars only' },
  { value: 6, name: 'Sun-like and brighter' },
];

/** A slider that shows its value moving and saves it once, when it is let go. */
function LookSlider({ label, title, value, min, max, step, show, onSave, testId }: { label: string; title: string; value: number; min: number; max: number; step: number; show: (v: number) => string; onSave: (v: number) => void; testId: string }) {
  const [live, setLive] = useState<number | null>(null);
  const save = () => { if (live !== null && live !== value) onSave(live); setLive(null); };
  return (
    <label className="slider" title={title}><span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={live ?? value} onChange={(e) => setLive(Number(e.target.value))} onPointerUp={save} onKeyUp={save} onBlur={save} data-testid={testId} />
      <span>{show(live ?? value)}</span>
    </label>
  );
}

/** Style mode: how territory is drawn on this map. */
function TerritoryLook() {
  const s = useStore();
  const layer = s.world!.get('layer', s.layerId);
  if (!layer) return null;
  const b = s.borderSettings;
  const look = parseJSON<{ fillOpacity?: number; borderWidth?: number }>(layer.style, {});
  const set = (patch: Parameters<typeof cmd.setMapBorders>[2]) => s.execute((w) => cmd.setMapBorders(w, layer.id, patch));
  return (
    <section className="section"><div className="section-head"><span>Territory</span></div><div className="world-options">
      <LookSlider label="Colour" title="How strongly each territory is coloured in. At 0 only the border lines are drawn." value={look.fillOpacity ?? 0.78} min={0} max={1} step={0.02}
        show={(v) => `${Math.round(v * 100)}%`} onSave={(v) => s.execute((w) => cmd.setLayerLook(w, layer.id, { fillOpacity: v }))} testId="look-fill" />
      <LookSlider label="Borders" title="How heavy the border lines and their glow are" value={look.borderWidth ?? 1.4} min={0.4} max={4} step={0.1}
        show={(v) => v.toFixed(1)} onSave={(v) => s.execute((w) => cmd.setLayerLook(w, layer.id, { borderWidth: v }))} testId="look-border" />
      <label className="check" title="The name of each power, sector, neutral zone and alliance, written across its territory"><input type="checkbox" checked={b.names} onChange={(e) => set({ names: e.target.checked })} data-testid="look-names" /> Names on territories</label>
      <label className="check" title="A ring in its holder's colour round every held star; a second, broken ring where it is occupied or disputed"><input type="checkbox" checked={b.rings} onChange={(e) => set({ rings: e.target.checked })} data-testid="look-rings" /> Rings round held stars</label>
    </div></section>
  );
}

/** Style mode: how the map is drawn, in sections. (Themes and finer control build on this in a later stage.) */
function StyleLists() {
  const s = useStore();
  const space = s.world!.get('map_space', s.spaceId)!;
  const cfg = starMapSettings(space)!;
  const scene = s.scene;
  const opt = (patch: Parameters<typeof cmd.setStarMapOptions>[2]) => s.execute((w) => cmd.setStarMapOptions(w, space.id, patch));
  return (
    <aside className="left" data-testid="star-options">
      <section className="section"><div className="section-head"><span>Stars</span></div><div className="world-options">
        <label className="check"><input type="checkbox" data-testid="star-names-toggle" checked={cfg.names} onChange={(e) => opt({ names: e.target.checked })} /> Star names</label>
        <label title="Most stars near the Sun are dim red dwarfs. Leave them out for a cleaner map. Major stars and capitals are always shown.">Stars shown<select data-testid="star-faintest" value={String(cfg.faintest)} onChange={(e) => opt({ faintest: e.target.value === 'null' ? null : Number(e.target.value) })}>
          {STAR_LIMITS.map((l) => <option key={String(l.value)} value={String(l.value)}>{l.name} ({shownStars(scene, { faintest: l.value }).length})</option>)}
        </select></label>
      </div></section>
      <section className="section"><div className="section-head"><span>Depth</span></div><div className="world-options">
        <label className="check" title="The map is flat: each star is shown where it lies over the map's plane. This writes how far above (↑) or below (↓) that plane it really is, in light-years.">
          <input type="checkbox" data-testid="star-heights-toggle" checked={cfg.heights} onChange={(e) => opt({ heights: e.target.checked })} /> Heights after the names
        </label>
        <label className="check" title="A line from each star to its real height at the map's own scale: up for above the plane, down and dashed for below.">
          <input type="checkbox" data-testid="star-stalks-toggle" checked={cfg.stalks} onChange={(e) => opt({ stalks: e.target.checked })} /> Height stalks
        </label>
        {(cfg.stalks || cfg.heights) && (
          <label title="Limit heights and stalks to the stars of one group">Heights and stalks for<select data-testid="star-depth-for" value={cfg.depthFor} onChange={(e) => opt({ depthFor: e.target.value })}>
            <option value="all">All stars</option>
            {scene.groups.map((g) => <option key={g.id} value={g.id}>Only “{g.name}” ({g.members.size})</option>)}
          </select></label>
        )}
      </div></section>
      <section className="section"><div className="section-head"><span>Lanes</span></div><div className="world-options">
        <label className="check" title="A lane between two stars at the same height is a straight line. The further apart in height they are, the taller its arc: the arc is as long as the real journey, at the map's own scale.">
          <input type="checkbox" data-testid="star-lane-arcs-toggle" checked={cfg.laneArcs} onChange={(e) => opt({ laneArcs: e.target.checked })} /> Lanes arc with depth
        </label>
        <label className="check" title="The real distance between a lane's two stars, in light-years.">
          <input type="checkbox" data-testid="star-lane-distances-toggle" checked={cfg.laneDistances} onChange={(e) => opt({ laneDistances: e.target.checked })} /> Distances on lanes
        </label>
      </div></section>
      <TerritoryLook />
      <section className="section"><div className="section-head"><span>Grid and size</span></div><div className="world-options">
        <label className="check" title="Rings of equal distance from the centre of the map, and spokes every 30°">
          <input type="checkbox" data-testid="star-grid-toggle" checked={cfg.grid} onChange={(e) => opt({ grid: e.target.checked })} /> Distance rings
        </label>
        <label title={`How far the map reaches from its centre, from ${STAR_MAP_MIN_RADIUS_LY} to ${STAR_MAP_MAX_RADIUS_LY} light-years. It cannot be smaller than its furthest star.`}>The map reaches (light-years)
          <NumberField value={cfg.radiusLy} min={STAR_MAP_MIN_RADIUS_LY} max={STAR_MAP_MAX_RADIUS_LY} step={5} onCommit={(n) => opt({ radiusLy: n })} testId="star-radius" />
        </label>
        <button className="link" onClick={() => s.set({ dialog: 'data-sources' })} data-testid="data-sources">Data sources and credits</button>
      </div></section>
    </aside>
  );
}
