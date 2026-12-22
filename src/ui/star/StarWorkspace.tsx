// The workspace of a star map: modes across the top (in the top bar), the mode's tools down a rail
// on the left, lists beside them, the tool's options above the map and a hint bar below it, one
// inspector on the right and time along the bottom. Planets keep their own, older screen.
import { MessagesButton } from '../components/Messages.tsx';
import { JobsPlace } from '../components/Jobs.tsx';
import { keyWords } from '../keys.ts';
import { Help, HelpNote } from '../components/Help.tsx';
import { useHelp } from '../help.ts';
import { useEffect, useRef, useState } from 'react';
import { LastChange } from '../components/UndoButtons.tsx';
import { useStore, store, NO_STAR_FILTER, type StarFilter } from '../store.ts';
import { TopBar, NumberField } from './StarPanels.tsx';
import { MapView } from './StarMapView.tsx';
import { Timeline } from './StarTimeline.tsx';
import { ShotsPanel, ShotEditor, ShotTimeline, ShotToolBar } from './StarShots.tsx';
import { starMapSettings, STAR_MAP_MIN_RADIUS_LY, STAR_MAP_MAX_RADIUS_LY } from '../../world-model/star-map.ts';
import { STAR_CLASSES, STAR_CLASS_SHORT, STAR_RANKS, STAR_VISIBILITY, starDistance, type Star, type StarClass } from '../../world-model/stars.ts';
import { STAR_COLOURS, shownStars } from '../../render-engine/stars.ts';
import { in3D } from '../../render-engine/camera.ts';
import { STAR_TOOLS, filterStars, filterIsOn, newGroup } from './tools.ts';
import { StarInspector } from './StarInspector.tsx';
import { StyleLists, StyleInspector, StyleOptions } from './Style.tsx';
import { Palette } from './StarMenus.tsx';
import { TERRITORY_TOOLS } from './territory.ts';
import { TerritoryLists, TerritoryOptions, TerritoryInspector } from './Territory.tsx';
import { RouteOptions, PlaceOptions, RegionOptions, useThings, useRouteTypes, placeTitle, regionTitle, PLACE_ICONS, REGION_ICONS } from './Routes.tsx';
import { routeTitle, routeTypeName, routeLength, stopPoints, dateText } from '../../world-model/routes.ts';
import { gregorian } from '../../core-time/index.ts';
import * as cmd from '../../domain/commands.ts';
import { ToolIcon } from '../shell/ToolIcon.tsx';
import { Icon } from '../components/Icon.tsx';
import { NotesCell, PlanHint, PlanLine } from '../plan/PlanNotes.tsx';
import { planAlone } from '../plan/turn.ts';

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
      <StarNotes />
      {s.starFold.left ? <FoldStrip side="left" names="Lists" /> : s.starMode === 'stars' ? <StarLists /> : s.starMode === 'territory' ? <TerritoryLists /> : <StyleLists />}
      <main className="center">
        <div className="options-slot"><ToolOptions /><PlanLine /></div>
        <MapView />
        <HintBar />
        <BareBack />
      </main>
      {s.starFold.right ? <FoldStrip side="right" names="Settings of what is chosen" /> : s.starMode === 'stars' ? <StarInspector /> : s.starMode === 'territory' ? <TerritoryInspector /> : <StyleInspector />}
      <FoldEdge side="left" />
      <FoldEdge side="right" />
      <footer className="bottom"><Timeline /></footer>
      {s.palette && <Palette />}
    </>
  );
}

/** (D482) A star map's Shots mode: its shots, the shot's preview and settings, and its timeline (as on the star line). */
export function StarShotsScreen() {
  const s = useStore();
  return (
    <>
      <TopBar />
      <StarNotes />
      {s.starFold.left ? <FoldStrip side="left" names="Shots" /> : <ShotsPanel />}
      <main className="center"><div className="options-slot"><ShotToolBar /><PlanLine /></div><MapView /><BareBack /></main>
      {s.starFold.right ? <FoldStrip side="right" names="Shot" /> : <ShotEditor />}
      <FoldEdge side="left" />
      <FoldEdge side="right" />
      <footer className="bottom"><ShotTimeline /></footer>
      {s.palette && <Palette />}
    </>
  );
}

/** (D666) In Plan the notes stand where the settings of what is chosen were, as wide. */
function StarNotes() {
  const s = useStore();
  return <div className="star-notes plan-only"><NotesCell taken={s.starFold.right ? 0 : (s.starSizes.rw ?? 318) - 4} /></div>;
}

/** (D501) The star screen's classes for its folded side panels. */
export const starFoldClass = (f: { left: boolean; right: boolean }): string => `${f.left ? ' fold-left' : ''}${f.right ? ' fold-right' : ''}`;

/** (D501, starmap-1) The small button on a side panel's edge: it folds the panel to a thin strip. */
function FoldEdge({ side }: { side: 'left' | 'right' }) {
  const s = useStore();
  if (s.starFold[side]) return side === 'left' ? <Grip side="bottom" /> : null;
  return <><Grip side={side} />{side === 'left' && <Grip side="bottom" />}<button className={`icon-only star-fold-edge ${side}`} onClick={() => s.setStarFold(side, true)} title="Fold this panel to a thin strip; a click on the strip opens it again" aria-label={`Fold the ${side} panel`} data-testid={`star-fold-${side}`}><Icon name={side === 'left' ? 'left' : 'right'} size={12} /></button></>;
}

/** (starmap-1) A side column's edge, or the timeline's top edge, dragged to make it wider or narrower (kept between
 *  visits); a double click gives the width it had at first. */
function Grip({ side }: { side: 'left' | 'right' | 'bottom' }) {
  const s = useStore();
  const key = side === 'bottom' ? 'bh' : side === 'right' ? 'rw' : s.mode !== 'world' ? 'plw' : s.starMode === 'style' ? 'slw' : 'lw';
  const [lo, hi] = side === 'bottom' ? [60, 420] : side === 'right' ? [220, 640] : [180, 620];
  const down = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const app = (e.currentTarget as HTMLElement).parentElement!, cs = getComputedStyle(app);
    const px = (v: string) => v.split(' ').map((x) => parseFloat(x));
    const cols = px(cs.gridTemplateColumns), rows = px(cs.gridTemplateRows);
    const start = side === 'bottom' ? rows[rows.length - 1] : side === 'right' ? cols[cols.length - 1] : cols[cols.length - 3];
    const x0 = e.clientX, y0 = e.clientY;
    if (side === 'bottom' && !store.starTimelineOpen) store.set({ starTimelineOpen: true }); // a slim strip dragged opens in full
    const move = (m: PointerEvent) => {
      const d = side === 'bottom' ? y0 - m.clientY : side === 'right' ? x0 - m.clientX : m.clientX - x0;
      store.setStarSize(key, Math.max(lo, Math.min(hi, start + d)));
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.dispatchEvent(new Event('resize')); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  };
  return <div className={side === 'bottom' ? 'row-grip' : `col-grip ${side}`} onPointerDown={down} onDoubleClick={() => store.setStarSize(key, undefined)}
    title={side === 'bottom' ? 'Drag to make the timeline taller or lower; double-click for its first height' : 'Drag to make this column wider or narrower; double-click for its first width'} data-testid={`star-grip-${side}`} />;
}

/** A side panel folded: a thin strip, opened again with a click. */
function FoldStrip({ side, names }: { side: 'left' | 'right'; names: string }) {
  const s = useStore();
  return (
    <button className={`${side} star-fold-strip`} onClick={() => s.setStarFold(side, false)} title={`Open again: ${names}`} aria-label={`Open ${names}`} data-testid={`star-folded-${side}`}>
      <span aria-hidden="true"><Icon name={side === 'left' ? 'right' : 'left'} size={12} /></span><span>{names}</span>
    </button>
  );
}

/** With the map alone (Shift+\), the way back. */
function BareBack() {
  const s = useStore();
  return <>
    {s.bare && <button className="small bare-back plan-away" onClick={() => s.toggleBare()} title={keyWords('Show the panels again (Shift+\\)')} data-testid="bare-back">Show the panels</button>}
    <button className="small bare-back plan-only notes-back" onClick={() => planAlone(false)} title={keyWords('Show the notes again (Shift+\\)')} data-testid="notes-back">Show the notes</button>
  </>;
}

/** The tools of the current mode, one under another, each with its one-letter key. */
function ToolRail() {
  const s = useStore();
  const tools = s.starMode === 'stars' ? STAR_TOOLS : s.starMode === 'territory' ? TERRITORY_TOOLS : [];
  const current = s.starMode === 'stars' ? s.starTool : s.tool;
  if (s.starMode === 'territory' && AREA_TOOLS.includes(current)) areaLast = current;
  const areaShown = areaLast;
  return (
    <nav className="rail" data-testid="tool-rail">
      {tools.filter((t) => !AREA_TOOLS.includes(t.id) || t.id === areaShown).map((t) => {
        const pick = (id: string) => (s.starMode === 'stars' ? s.set({ starTool: id as typeof s.starTool, routeDraft: [], regionDraft: [], regionStars: [], measure: [] }) : s.set({ tool: id as typeof s.tool, treatyDraft: [], measure: [] }));
        const button = (x: typeof t) => (
          <button key={x.id} className={current === x.id ? 'on' : ''} title={keyWords(`${x.name} (${x.key})\n${x.hint}`)} onClick={() => pick(x.id)}
            data-testid={s.starMode === 'stars' ? `star-tool-${x.id}` : `tool-${x.id}`}>
            <ToolIcon id={x.id} /><span className="name">{x.name}</span><span className="kbd">{x.key}</span>
          </button>
        );
        if (!AREA_TOOLS.includes(t.id)) return button(t);
        // (starmap-74) The three area tools under one button that shows the last one used; the others on hover.
        return (
          <div key="areas" className="rail-stack" data-testid="tool-stack-area">
            {button(t)}
            <div className="rail-flyout">{tools.filter((x) => AREA_TOOLS.includes(x.id) && x.id !== t.id).map(button)}</div>
          </div>
        );
      })}
    </nav>
  );
}

const AREA_TOOLS: string[] = ['lasso', 'polygon', 'vertex'];
let areaLast = 'lasso';

/** The settings of the tool in hand, in a strip above the map. */
function ToolOptions() {
  const s = useStore();
  const w = s.world!;
  const scene = s.scene;
  const cfg = starMapSettings(w.get('map_space', s.spaceId))!;
  if (s.starMode === 'territory') return <TerritoryOptions />;
  if (s.starMode === 'style') return <StyleOptions />;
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
        <label className="check inline" title="Hidden stars as faint dashed rings, to find them; never on the finished map.">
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
        <button onClick={() => s.set({ dialog: 'add-stars' })} title="Make many stars at once, or add the real stars" data-testid="open-add-stars">Add many stars…</button>
      </>}
      {t === 'move' && (locked > 0
        ? <span>{locked === 1 ? 'The selected star is' : `${locked} of the selected stars are`} locked in place. <button className="small" onClick={() => s.execute((wd) => cmd.updateStars(wd, sel.filter((id) => scene.byId.get(id)?.locked), { locked: false }))} data-testid="unlock-selected">Unlock</button></span>
        : sel.length > 1 && <span className="muted">{sel.length} stars move together.</span>)}
      {t === 'group' && <>
        <label className="inline">Paint stars into
          <select value={s.brushGroupId ?? ''} onChange={(e) => s.set({ brushGroupId: e.target.value || null })} data-testid="brush-group">
            <option value="">{scene.groups.length ? 'Choose a group…' : 'No group yet: painting makes one'}</option>
            {scene.groups.map((g) => <option key={g.id} value={g.id}>{g.name} ({g.members.size})</option>)}
          </select>
        </label>
        {s.brushGroupId && scene.groupById.get(s.brushGroupId) && <span className="swatch big" style={{ background: scene.groupById.get(s.brushGroupId)!.color }} />}
        <button onClick={() => newGroup()} data-testid="brush-new-group">+ New group</button>
      </>}
      {t === 'route' && <RouteOptions />}
      {t === 'place' && <PlaceOptions />}
      {t === 'region' && <RegionOptions />}
      {t === 'measure' && (a && b
        ? <span data-testid="measure-result">{a.name} to {b.name}: {a.star && b.star ? <><b>{starDistance(a.star, b.star).toFixed(2)} light-years</b> in space · </> : null}{Math.hypot(a.x - b.x, a.y - b.y).toFixed(2)} light-years on the map <button className="small" onClick={() => s.set({ measure: [] })}>Clear</button></span>
        : a && <span className="muted">From {a.name}</span>)}
      <span className="spacer" />
      {sel.length > 0 && <span className="chip" data-testid="selection-count">{sel.length} {sel.length === 1 ? 'star' : 'stars'} selected <button className="x icon-only" title="Clear the selection (Esc)" onClick={() => s.set({ selection: null })}><Icon name="close" /></button></span>}
    </div>
  );
}

/** What the tool in hand expects next, and the last change with Undo in reach. */
function HintBar() {
  const s = useStore();
  const hint = s.starMode === 'stars' ? STAR_TOOLS.find((t) => t.id === s.starTool)!.hint
    : s.starMode === 'territory' ? (TERRITORY_TOOLS.find((t) => t.id === s.tool) ?? TERRITORY_TOOLS[0]).hint
    : 'Drag to move the map, wheel to zoom; click empty space for the map’s own settings.';
  // (D6000) In 3D the mouse has more to do: said beside what the tool does.
  const draws = s.starMode === 'territory' && (s.tool === 'lasso' || s.tool === 'polygon');
  const deep = s.mode === 'world' && in3D(s.camera) ? `${draws ? 'Alt+Right-drag' : 'Drag'} turns · Right-drag moves · Scroll zooms · Middle-drag flies` : '';
  const quiet = !useHelp().on;
  const name = s.starMode === 'stars' ? STAR_TOOLS.find((t) => t.id === s.starTool)!.name : s.starMode === 'territory' ? (TERRITORY_TOOLS.find((t) => t.id === s.tool) ?? TERRITORY_TOOLS[0]).name : 'Style';
  return (
    <div className="hintbar" data-testid="hintbar">
      {/* (D500) With help texts off, the tool's name and its hint behind a ?. */}
      <span className="hint plan-away" data-testid="hint">{quiet ? <><b>{name}</b><Help label="What it does">{keyWords(hint)}</Help>{deep && <> {deep}</>}</> : deep ? (s.starMode === 'style' ? deep : `${deep} · ${keyWords(hint)}`) : keyWords(hint)}</span>
      <PlanHint />
      <span className="plan-away status-now"><LastChange /></span>
      <JobsPlace />
      <MessagesButton />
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

/** The lists of Stars mode: every star (searched and filtered), the groups, the routes, and the places and regions. */
function StarLists() {
  const s = useStore();
  const scene = s.scene;
  const things = useThings();
  const tab = s.starList;
  return (
    <aside className="left star-lists" data-testid="star-lists">
      <div className="list-tabs">
        <button className={`list-tab ${tab === 'stars' ? 'on' : ''}`} onClick={() => s.set({ starList: 'stars' })} data-testid="list-stars">Stars{scene.stars.length > 0 && <span className="count"> {scene.stars.length.toLocaleString()}</span>}</button>
        <button className={`list-tab ${tab === 'groups' ? 'on' : ''}`} onClick={() => s.set({ starList: 'groups' })} data-testid="list-groups">Groups{scene.groups.length > 0 && <span className="count"> {scene.groups.length}</span>}</button>
        <button className={`list-tab ${tab === 'routes' ? 'on' : ''}`} onClick={() => s.set({ starList: 'routes' })} data-testid="list-routes">Routes{things.routes.length > 0 && <span className="count"> {things.routes.length}</span>}</button>
        <button className={`list-tab ${tab === 'places' ? 'on' : ''}`} onClick={() => s.set({ starList: 'places' })} data-testid="list-places" title="Places, text and regions">Places, regions{things.places.length + things.regions.length > 0 && <span className="count"> {things.places.length + things.regions.length}</span>}</button>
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
          {!scene.groups.length && <div className="muted pad">No groups yet. Select stars, then + Group, or paint with the Group brush (G).<HelpNote id="star-groups-intro" times={1}>A group is any set of stars you handle together: a sector, an alliance, the stars of one story.</HelpNote></div>}
        </div>
      )}
      {tab === 'routes' && <RouteList />}
      {tab === 'places' && <PlaceList />}
    </aside>
  );
}

/** The dates something is on the map, in a few words ('' when always). */
function whenText(item: { opens: Parameters<typeof dateText>[0]; closes: Parameters<typeof dateText>[0] }): string {
  const y = (t: NonNullable<typeof item.opens>) => gregorian.format(t, 'year');
  if (item.opens && item.closes) return `${y(item.opens)}–${y(item.closes)}`;
  if (item.opens) return `from ${y(item.opens)}`;
  if (item.closes) return `until ${y(item.closes)}`;
  return '';
}

function RouteList() {
  const s = useStore();
  const scene = s.scene;
  const things = useThings();
  const types = useRouteTypes();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('any');
  const [kindsOpen, setKindsOpen] = useState(false);
  const query = q.trim().toLowerCase();
  const list = things.routes.filter((r) => (kind === 'any' || r.type === kind) && (!query || routeTitle(r, scene.byId).toLowerCase().includes(query)
    || r.stops.some((st) => 'star' in st && scene.byId.get(st.star)?.name.toLowerCase().includes(query))));
  const selId = s.selection?.kind === 'route' ? s.selection.id : '';
  const counts = new Map<string, number>();
  for (const r of things.routes) counts.set(r.type, (counts.get(r.type) ?? 0) + 1);
  return (
    <>
      <div className="list-search">
        <input value={q} placeholder="Search routes" onChange={(e) => setQ(e.target.value)} data-testid="route-search" />
        <select value={kind} onChange={(e) => setKind(e.target.value)} title="Only routes of one kind" data-testid="route-kind-filter">
          <option value="any">Every kind</option>
          {types.filter((t) => counts.has(t.id)).map((t) => <option key={t.id} value={t.id}>{t.name} ({counts.get(t.id)})</option>)}
        </select>
      </div>
      <div className="list-actions">
        <button onClick={() => s.set({ starTool: 'route', routeDraft: [] })} title="Pick the Route tool (L) and click star after star" data-testid="route-new">+ Route</button>
        <button onClick={() => s.set({ dialog: 'network' })} title="Join many stars at once: by distance, shortest web, or nearest." data-testid="open-network">Join stars…</button>
        <button className={kindsOpen ? 'on' : ''} onClick={() => setKindsOpen(!kindsOpen)} title="The kinds of route: add your own, rename or delete them" data-testid="route-kinds-toggle">Kinds</button>
      </div>
      {kindsOpen && <RouteKinds counts={counts} />}
      <VirtualList items={list} rowHeight={26} keyOf={(r) => r.id} testId="route-list" scrollTo={selId ? list.findIndex((r) => r.id === selId) : -1} render={(r) => (
        <div className={`row nowrap ${r.id === selId ? 'sel' : ''} ${r.visible ? '' : 'dim'}`} onClick={() => s.set({ selection: { kind: 'route', id: r.id } })} title={`${routeTypeName(types, r.type)} · ${r.stops.length} stops${whenText(r) ? ` · ${whenText(r)}` : ''}`} data-testid="route-row">
          <input type="checkbox" checked={r.visible} title="Show or hide this route" onClick={(e) => e.stopPropagation()} onChange={(e) => s.execute((w) => cmd.updateRoute(w, r.id, { visible: e.target.checked }))} />
          <span className="grow ellipsis">{routeTitle(r, scene.byId)}</span>
          {r.travel && <span className="mark" title="A traveller moves along it"><Icon name="arrow-right" size={12} /></span>}
          <span className="muted">{routeLength(stopPoints(r, scene.byId)).toFixed(1)} ly</span>
        </div>
      )} />
      {!things.routes.length && <div className="muted pad">No routes yet. Pick the <b>Route</b> tool (L) and click star after star, then double-click the last; or right-click a star and choose <i>Start a route here</i>. <b>Join stars…</b> lays many at once.</div>}
      {things.routes.length > 0 && !list.length && <div className="muted pad">No route matches.</div>}
    </>
  );
}

/** The kinds of route a map has: the built-in ones, and its own (which can be renamed and deleted). */
function RouteKinds({ counts }: { counts: Map<string, number> }) {
  const s = useStore();
  const types = useRouteTypes();
  const [naming, setNaming] = useState('');
  return (
    <div className="kinds" data-testid="route-kinds">
      {types.map((t) => (
        <div key={t.id} className="row plain nowrap" data-testid="route-kind-row">
          {naming === t.id
            ? <TextFieldLite value={t.name} onCommit={(name) => { setNaming(''); s.execute((w) => cmd.renameRouteType(w, s.spaceId, t.id, name)); }} />
            : <span className="grow ellipsis">{t.name}</span>}
          <span className="muted">{counts.get(t.id) ?? 0}</span>
          <button className="small" title={`Change how every ${t.name.toLowerCase()} looks`} onClick={() => { s.setStarMode('style'); s.set({ selection: null, styleCat: 'routes', styleRouteKind: t.id }); }}>Style</button>
          {!t.builtin && <>
            <button className="small icon-only" title="Rename this kind" aria-label="Rename this kind" onClick={() => setNaming(t.id)} data-testid="route-kind-rename"><Icon name="edit" size={12} /></button>
            <button className="small icon-only" disabled={!!counts.get(t.id)} title={counts.get(t.id) ? 'Give its routes another kind first' : 'Delete this kind'} aria-label="Delete this kind" onClick={() => s.execute((w) => cmd.deleteRouteType(w, s.spaceId, t.id))} data-testid="route-kind-delete"><Icon name="close" size={12} /></button>
          </>}
        </div>
      ))}
      <NewKindRow />
    </div>
  );
}

function NewKindRow() {
  const s = useStore();
  return (
    <label>
      <TextFieldLite value="" placeholder="New kind, e.g. Smugglers' run" testId="route-kind-new" onCommit={(name) => s.execute((w) => cmd.addRouteType(w, s.spaceId, name))} />
    </label>
  );
}

/** A small text box that saves on Enter or when left, and empties after a new name is given. */
function TextFieldLite({ value, onCommit, placeholder, testId }: { value: string; onCommit: (v: string) => void; placeholder?: string; testId?: string }) {
  const [text, setText] = useState(value);
  const commit = () => { const t = text.trim(); if (t && t !== value) onCommit(t); setText(value); };
  return <input value={text} placeholder={placeholder} autoFocus={!!value} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') setText(value); }} data-testid={testId} />;
}

function PlaceList() {
  const s = useStore();
  const scene = s.scene;
  const things = useThings();
  const sel = s.selection;
  const pick = (kind: 'place' | 'region', id: string) => s.set({ selection: { kind, id } });
  const where = (p: (typeof things.places)[number]) => (p.starId ? scene.byId.get(p.starId)?.name ?? '' : 'open space');
  return (
    <div className="list-body">
      <div className="list-actions">
        <button onClick={() => s.set({ starTool: 'place' })} title="Pick the Place tool (P)" data-testid="place-new">+ Place</button>
        <button onClick={() => s.set({ starTool: 'text' })} title="Pick the Text tool (T)" data-testid="text-new">+ Text</button>
        <button onClick={() => s.set({ starTool: 'region' })} title="Pick the Region tool (E)" data-testid="region-new">+ Region</button>
      </div>
      <h4 className="pad">Places <span className="count">{things.places.length}</span></h4>
      {things.places.map((p) => (
        <div key={p.id} className={`row nowrap ${sel?.kind === 'place' && sel.id === p.id ? 'sel' : ''} ${p.visible ? '' : 'dim'}`} onClick={() => pick('place', p.id)} data-testid="place-row">
          <span className="mark"><Icon name={PLACE_ICONS[p.kind]} size={12} /></span>
          <span className="grow ellipsis">{placeTitle(p)}</span>
          <span className="muted ellipsis">{[p.kind === 'text' ? '' : where(p), whenText(p)].filter((x) => x).join(' · ')}</span>
        </div>
      ))}
      {!things.places.length && <div className="muted pad">No places yet. Pick the <b>Place</b> tool (P) to mark a station, battle, fleet, anomaly or range ring; the <b>Text</b> tool (T) writes free words on the map.</div>}
      <h4 className="pad">Regions <span className="count">{things.regions.length}</span></h4>
      {things.regions.map((r) => (
        <div key={r.id} className={`row nowrap ${sel?.kind === 'region' && sel.id === r.id ? 'sel' : ''} ${r.visible ? '' : 'dim'}`} onClick={() => pick('region', r.id)} data-testid="region-row">
          <span className="mark"><Icon name={REGION_ICONS[r.kind]} size={12} /></span>
          <span className="grow ellipsis">{regionTitle(r)}</span>
          <span className="muted">{whenText(r)}</span>
        </div>
      ))}
      {!things.regions.length && <div className="muted pad">No regions yet. Pick the <b>Region</b> tool (E) to draw a nebula, hazard, rift or zone, or to wrap one round some stars.</div>}
    </div>
  );
}

/** (starmap-28) A right-click on a star in the list opens the map's quick menu for it, at the map's edge beside the row. */
function starRowMenu(e: React.MouseEvent, star: Star): void {
  e.preventDefault();
  const wrap = document.querySelector('.star-screen .map-wrap');
  if (!wrap) return;
  const r = wrap.getBoundingClientRect();
  if (!store.starIds.includes(star.id)) store.selectStars([star.id]);
  store.set({ contextMenu: { x: Math.max(4, e.clientX - r.left), y: Math.max(4, Math.min(r.height - 40, e.clientY - r.top)), starId: star.id, at: [star.x, star.y] } });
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
        <input value={f.text} placeholder="Search stars" title="Any of a star's names finds it" onChange={(e) => set({ text: e.target.value })} data-testid="star-search" />
        <button className={on && !f.text.trim() || open ? 'on' : ''} title="Narrow the list by rank, visibility, type, group or origin" onClick={() => setOpen(!open)} data-testid="star-filters-toggle">Filter</button>
      </div>
      {open && (
        <div className="filters" data-testid="star-filters">
          <label>Rank<select value={String(f.rank)} onChange={(e) => set({ rank: pick<0 | 1 | 2>(e.target.value, true) })} data-testid="filter-rank"><option value="any">Any</option>{STAR_RANKS.map((r, i) => <option key={r} value={i}>{r}</option>)}</select></label>
          <label>Shown as<select value={String(f.visibility)} onChange={(e) => set({ visibility: pick<0 | 1 | 2>(e.target.value, true) })} data-testid="filter-visibility"><option value="any">Any</option>{STAR_VISIBILITY.map((r, i) => <option key={r} value={i}>{r}</option>)}</select></label>
          <label>Type<select value={f.cls} onChange={(e) => set({ cls: pick<StarClass>(e.target.value, false) })} data-testid="filter-type"><option value="any">Any</option>{classes.map((c) => <option key={c} value={c}>{STAR_CLASS_SHORT[c]}</option>)}</select></label>
          <label>Group<select value={f.group} onChange={(e) => set({ group: e.target.value })} data-testid="filter-group"><option value="any">Any</option><option value="none">In no group</option>{scene.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
          <label>Real or invented<select value={f.source} onChange={(e) => set({ source: e.target.value as StarFilter['source'] })} data-testid="filter-source"><option value="any">Any</option><option value="real">Real stars</option><option value="gen">Generated</option><option value="own">Made by hand</option></select></label>
        </div>
      )}
      <div className="list-count">
        <span data-testid="star-count">{on ? `${list.length.toLocaleString()} of ${scene.stars.length.toLocaleString()}` : `${scene.stars.length.toLocaleString()} ${scene.stars.length === 1 ? 'star' : 'stars'}`}</span>
        {on && <button className="link" onClick={() => s.set({ starFilter: NO_STAR_FILTER })} data-testid="star-filter-clear">Clear</button>}
        <span className="spacer" />
        <button className="small" disabled={!list.length} title={keyWords('Select every star in this list (Ctrl+A)')} onClick={() => s.selectStars(list.map((x) => x.id))} data-testid="star-select-all">Select all</button>
      </div>
      <VirtualList items={list} rowHeight={26} keyOf={(x) => x.id} scrollTo={single} testId="star-list" render={(star, i) => (
        <div className={`row star-row ${selected.has(star.id) ? 'sel' : ''} ${star.visibility === 2 ? 'hidden-star' : star.visibility === 1 ? 'dim' : ''}`} onClick={(e) => click(star, i, e)} onDoubleClick={() => s.centreOn(star, 1.5)} onContextMenu={(e) => starRowMenu(e, star)} title="Double-click to centre it on the map; right-click for its quick menu" data-testid="star-row">
          <span className="dot" style={{ background: STAR_COLOURS[star.cls] }} />
          <span className="grow name">{star.name}</span>
          {star.rank > 0 && <span className="mark" title={STAR_RANKS[star.rank]}><Icon name={star.rank === 2 ? 'star' : 'key'} size={12} /></span>}
          {star.visibility > 0 && <span className="mark" title={STAR_VISIBILITY[star.visibility]}><Icon name={star.visibility === 2 ? 'eye-off' : 'hidden'} size={12} /></span>}
          {(scene.groupsOf.get(star.id) ?? []).slice(0, 3).map((g) => <span key={g.id} className="pip" style={{ background: g.color }} title={g.name} />)}
          <span className="muted dist">{star.distance.toFixed(1)} ly</span>
        </div>
      )} />
      {!scene.stars.length && (
        <div className="muted pad">This map has no stars yet. Pick the <b>Add star</b> tool (A) and click the map, or make many at once.
          <div className="buttons"><button onClick={() => s.set({ dialog: 'add-stars' })} data-testid="empty-add-stars">Add stars…</button></div>
        </div>
      )}
      {scene.stars.length > 0 && !list.length && <div className="muted pad">No star matches. <button className="link" onClick={() => s.set({ starFilter: NO_STAR_FILTER })}>Clear the search</button></div>}
    </>
  );
}
