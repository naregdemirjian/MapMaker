// The inspector of a star map's Stars mode: everything about whatever is selected: one
// star, many stars at once, or a group; with nothing selected, the map itself.
import { useFocusRequest as useFocusRequestOf } from '../keys.ts';
import { useEffect, useRef, useState } from 'react';
import { settled } from '../keep-typed.ts';
import { useStore } from '../store.ts';
import { NumberField } from './StarPanels.tsx';
import { keyWords } from '../keys.ts';
import { starMapSettings, STAR_MAP_MIN_RADIUS_LY, STAR_MAP_MAX_RADIUS_LY } from '../../world-model/star-map.ts';
import { isGalacticOrientation } from '../../world-model/star-frame.ts';
import { saveStarList } from './ImportStars.tsx';
import { STAR_CLASSES, STAR_CLASS_NAMES, STAR_CLASS_SHORT, STAR_RANKS, STAR_VISIBILITY, neighboursOf, starDistance, distanceFromCentreText, centreName, type Star, type StarGroup } from '../../world-model/stars.ts';
import { STAR_COLOURS } from '../../render-engine/stars.ts';
import { growSelection, newGroup, placeAt } from './tools.ts';
import { standingOf } from './territory.ts';
import * as cmd from '../../domain/commands.ts';
import { RoutePanel, PlacePanel, RegionPanel, useThings, useRouteTypes, placeTitle, PLACE_ICONS } from './Routes.tsx';
import { routeTitle, routeTypeName } from '../../world-model/routes.ts';

export function StarInspector() {
  const s = useStore();
  const sel = s.selection;
  const scene = s.scene;
  const stars = sel?.kind === 'stars' ? sel.ids.map((id) => scene.byId.get(id)).filter((x): x is Star => !!x) : [];
  const group = sel?.kind === 'starGroup' ? scene.groupById.get(sel.id) : undefined;
  const things = useThings();
  const route = sel?.kind === 'route' ? things.routeById.get(sel.id) : undefined;
  const place = sel?.kind === 'place' ? things.placeById.get(sel.id) : undefined;
  const region = sel?.kind === 'region' ? things.regionById.get(sel.id) : undefined;
  return (
    <aside className="right" data-testid="star-inspector">
      {stars.length === 1 && <StarPanel star={stars[0]} />}
      {stars.length > 1 && <BulkPanel stars={stars} />}
      {group && <GroupPanel group={group} />}
      {route && <RoutePanel route={route} />}
      {place && <PlacePanel place={place} />}
      {region && <RegionPanel region={region} />}
      {!stars.length && !group && !route && !place && !region && <MapPanel />}
    </aside>
  );
}

/** A row of buttons where one is the current value (none lit when the selection is mixed). */
function Choice({ options, value, onPick, testId }: { options: readonly string[]; value: number | null; onPick: (i: number) => void; testId: string }) {
  return (
    <div className="seg fill">
      {options.map((o, i) => <button key={o} className={value === i ? 'on' : ''} onClick={() => value !== i && onPick(i)} data-testid={`${testId}-${i}`}>{o}</button>)}
    </div>
  );
}

/** A text box that saves when you press Enter or leave it. */
export function TextField({ value, onCommit, testId, focusKey, placeholder, allowEmpty }: { value: string; onCommit: (v: string) => void; testId?: string; focusKey?: number; placeholder?: string; allowEmpty?: boolean }) {
  const [text, setText] = useState(value);
  const ref = useRef<HTMLInputElement | null>(null);
  useEffect(() => setText(value), [value]);
  useEffect(() => { if (focusKey) { ref.current?.focus(); ref.current?.select(); } }, [focusKey]);
  const commit = () => { const t = text.trim(); if (!t && !allowEmpty) { setText(value); return; } if (t !== value) onCommit(t); };
  return <input ref={ref} value={text} placeholder={placeholder} onChange={(e) => setText(e.target.value)} onBlur={() => settled(text) && commit()} onKeyDown={(e) => { if (e.key === 'Enter') { commit(); (e.target as HTMLInputElement).blur(); } if (e.key === 'Escape') { setText(value); (e.target as HTMLInputElement).blur(); } }} data-testid={testId} data-keep="" />;
}

/** (Now the app's one, keys.ts: a thing double-clicked on any map puts its name ready too, D502.) */
export function useFocusRequest(): number {
  const s = useStore();
  return useFocusRequestOf(s.focusName);
}

function StarPanel({ star }: { star: Star }) {
  const s = useStore();
  const scene = s.scene;
  const things = useThings();
  const types = useRouteTypes();
  const [notes, setNotes] = useState(star.notes);
  useEffect(() => setNotes(star.notes), [star.id, star.notes]);
  const focusKey = useFocusRequest();
  const up = (patch: cmd.StarPatch) => s.execute((w) => cmd.updateStars(w, [star.id], patch));
  const through = things.routes.filter((r) => r.stops.some((st) => 'star' in st && st.star === star.id));
  const placesHere = things.places.filter((p) => p.starId === star.id);
  const near = s.starNeighbourRange > 0 ? neighboursOf(scene.stars.filter((o) => o.visibility !== 2 || s.showHiddenStars), star, s.starNeighbourRange).filter((n) => n.distance > 0.05) : [];
  const hasLane = (id: string) => through.some((r) => r.type === 'lane' && r.stops.length === 2 && r.stops.some((st) => 'star' in st && st.star === id));
  const toggleLane = (o: Star) => s.execute((w) => cmd.toggleStarLane(w, s.spaceId, star.id, o.id));
  const st = standingOf(star);
  const renamed = !!star.original && star.original !== star.name;
  return (
    <div className="panel" data-testid="star-panel">
      {/* (starmap-63) The heading is the box that renames. */}
      <h3 className="name-head" title="Click to rename"><span className="dot big" style={{ background: STAR_COLOURS[star.cls] }} /><TextField key={star.id} value={star.name} onCommit={(name) => up({ name })} testId="star-name" focusKey={focusKey} /></h3>
      {(renamed || star.designation) && (
        <div className="muted small-note" data-testid="star-original">
          {renamed && <>Came as <b>{star.original}</b> · <button className="link" onClick={() => s.execute((w) => cmd.restoreStarName(w, star.id))} data-testid="star-restore-name">give that name back</button></>}
          {renamed && star.designation ? <br /> : null}{star.designation && <>Catalogue name: {star.designation}</>}
        </div>
      )}
      <label>Rank</label>
      <Choice options={STAR_RANKS} value={star.rank} onPick={(rank) => up({ rank })} testId="star-rank" />
      <label title="Shown: drawn and named. Dimmed: a small, unnamed background dot. Hidden: not on the map at all.">Show as</label>
      <Choice options={STAR_VISIBILITY} value={star.visibility} onPick={(visibility) => up({ visibility })} testId="star-vis" />
      {/* (starmap-30) Notes near the top, under the name and rank. */}
      <label>Notes<textarea rows={4} value={notes} placeholder="Anything worth remembering. Shown on the star's hover card." onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== star.notes && up({ notes })} data-testid="star-notes" data-keep="" /></label>
      <div className="stat column" data-testid="star-facts">
        <div>{distanceFromCentreText(scene, star).replace(/ ly /, ' light-years ')}</div>
        <div>{st.owner ? <>Held by <span className="swatch" style={{ background: st.owner.color }} /> <b>{st.owner.name}</b></> : st.inside ? <>Not claimed; inside the territory of <span className="swatch" style={{ background: st.inside.color }} /> <b>{st.inside.name}</b></> : <>Held by <b>nobody</b></>} on the map's date</div>
      </div>
      <h4>Groups</h4>
      <div className="group-checks">
        {scene.groups.map((g) => (
          <label key={g.id} className="check"><input type="checkbox" checked={g.members.has(star.id)} onChange={(e) => s.execute((w) => cmd.setStarGroupMembers(w, g.id, [star.id], e.target.checked))} data-testid="star-group-check" /><span className="swatch" style={{ background: g.color }} /> {g.name}</label>
        ))}
        <button className="link" onClick={() => newGroup([star.id])} data-testid="star-new-group">+ New group with this star</button>
      </div>
      {/* (starmap-30) Type, brightness and position, seldom changed, under More. */}
      <details className="more-fold" data-testid="star-more">
      <summary>More: type, brightness, position</summary>
      <div className="two">
        <label>Type<select value={star.cls} onChange={(e) => up({ cls: e.target.value })} title={STAR_CLASS_NAMES[star.cls]} data-testid="star-type">{STAR_CLASSES.map((c) => <option key={c} value={c}>{STAR_CLASS_SHORT[c]}</option>)}</select></label>
        <label title="Absolute magnitude: how bright the star really is. Lower is brighter; the Sun is 4.8. It sets the size of the star on the map.">Brightness <span className="muted small">(lower is brighter)</span><NumberField value={Math.round(star.absMag * 100) / 100} step={0.5} min={-10} max={25} onCommit={(n) => up({ abs_mag: n })} testId="star-brightness" /></label>
      </div>
      <h4>Position (light-years)</h4>
      <div className="three">
        <label title="Across the map: right is positive">Across<NumberField value={Math.round(star.x * 1000) / 1000} step={0.5} onCommit={(n) => up({ x: n })} testId="star-x" /></label>
        <label title="Up the map: up is positive">Up<NumberField value={Math.round(star.y * 1000) / 1000} step={0.5} onCommit={(n) => up({ y: n })} testId="star-y" /></label>
        <label title="Above (+) or below (−) the map's plane">Height<NumberField value={Math.round(star.height * 1000) / 1000} step={0.5} onCommit={(n) => up({ z: n })} testId="star-height" /></label>
      </div>
      <label className="check" title="A locked star cannot be dragged or given a new place. The real stars start locked, so an accurate map stays accurate.">
        <input type="checkbox" checked={star.locked} onChange={(e) => up({ locked: e.target.checked })} data-testid="star-locked" /> Locked in place{star.source.startsWith('hyg:') ? ' (a real star, at its measured position)' : ''}
      </label>
      </details>
      {through.length > 0 && <>
        <h4>Routes through {star.name}</h4>
        {through.slice(0, 40).map((r) => (
          <div key={r.id} className="row nowrap" onClick={() => s.set({ selection: { kind: 'route', id: r.id } })} data-testid="star-route-row">
            <span className="grow ellipsis">{routeTitle(r, scene.byId)}</span><span className="muted">{routeTypeName(types, r.type)}</span>
          </div>
        ))}
        {through.length > 40 && <div className="muted">…and {through.length - 40} more.</div>}
      </>}
      {placesHere.length > 0 && <>
        <h4>Places at {star.name}</h4>
        {placesHere.map((p) => (
          <div key={p.id} className="row nowrap" onClick={() => s.set({ selection: { kind: 'place', id: p.id } })} data-testid="star-place-row">
            <span className="mark">{PLACE_ICONS[p.kind]}</span><span className="grow ellipsis">{placeTitle(p)}</span>
          </div>
        ))}
      </>}
      <div className="buttons">
        <button className="small" onClick={() => s.set({ starTool: 'route', routeDraft: [{ star: star.id }], selection: null })} title="Pick the Route tool with this star as the first stop" data-testid="star-start-route">Start a route here</button>
        <button className="small" onClick={() => { s.set({ starTool: 'place', measure: [], routeDraft: [] }); placeAt({ starId: star.id }); }} title="A place at this star, at once (as in its right-click menu); the Place tool stays in hand for more" data-testid="star-add-place">Put a place here</button>
      </div>
      <h4>Nearest in space</h4>
      <label title="The map is flat, so stars that look close can be far apart in depth. This lists the stars truly within this distance, and draws a dashed arc to each (never exported). + Lane joins it with a plain two-star route.">Within (light-years)
        <input type="number" min={0} max={50} step={1} value={s.starNeighbourRange} data-testid="star-neighbour-range" onChange={(e) => s.set({ starNeighbourRange: Math.max(0, Math.min(50, Number(e.target.value) || 0)) })} />
      </label>
      {near.slice(0, 40).map((n) => (
        <div key={n.star.id} className="row" data-testid="star-neighbour-row" onClick={() => s.selectStars([n.star.id])}>
          {n.star.name}<span className="muted"> · {n.distance.toFixed(1)} ly ({n.onMap.toFixed(1)} on the flat map)</span>
          <button className="small" onClick={(e) => { e.stopPropagation(); toggleLane(n.star); }}>{hasLane(n.star.id) ? 'Remove lane' : '+ Lane'}</button>
        </div>
      ))}
      {s.starNeighbourRange > 0 && !near.length && <div className="muted">No other star is that near.</div>}
      {near.length > 40 && <div className="muted">…and {near.length - 40} more.</div>}
      {near.length > 0 && <button className="link" onClick={() => growSelection(s.starNeighbourRange)} data-testid="star-select-near">Select these {near.length} too</button>}
      <button className="danger" onClick={() => s.execute((w) => cmd.deleteStars(w, [star.id]))} data-testid="star-delete">Delete this star</button>
    </div>
  );
}

function BulkPanel({ stars }: { stars: Star[] }) {
  const s = useStore();
  const scene = s.scene;
  const ids = stars.map((x) => x.id);
  const same = <T,>(f: (x: Star) => T): T | null => (stars.every((x) => f(x) === f(stars[0])) ? f(stars[0]) : null);
  const up = (patch: cmd.StarPatch) => s.execute((w) => cmd.updateStars(w, ids, patch));
  const locked = stars.filter((x) => x.locked).length;
  const cls = same((x) => x.cls);
  const [range, setRange] = useState(s.starNeighbourRange || 8);
  return (
    <div className="panel" data-testid="bulk-panel">
      <h3>{stars.length} stars selected</h3>
      <div className="muted small-note">{stars.slice(0, 6).map((x) => x.name).join(', ')}{stars.length > 6 ? ` and ${stars.length - 6} more` : ''}. Whatever you change here changes all of them, as one step.</div>
      <label>Rank</label>
      <Choice options={STAR_RANKS} value={same((x) => x.rank)} onPick={(rank) => up({ rank })} testId="bulk-rank" />
      <label>Show as</label>
      <Choice options={STAR_VISIBILITY} value={same((x) => x.visibility)} onPick={(visibility) => up({ visibility })} testId="bulk-vis" />
      <h4>Groups</h4>
      {scene.groups.map((g) => {
        const n = ids.filter((id) => g.members.has(id)).length;
        return (
          <div key={g.id} className="row plain" data-testid="bulk-group-row">
            <span className="swatch" style={{ background: g.color }} /><span className="grow">{g.name}</span><span className="muted">{n} of {ids.length}</span>
            <button className="small" disabled={n === ids.length} onClick={() => s.execute((w) => cmd.setStarGroupMembers(w, g.id, ids, true))} data-testid="bulk-group-add">Add</button>
            <button className="small" disabled={n === 0} onClick={() => s.execute((w) => cmd.setStarGroupMembers(w, g.id, ids, false))} data-testid="bulk-group-remove">Remove</button>
          </div>
        );
      })}
      <button className="link" onClick={() => newGroup(ids)} data-testid="bulk-new-group">+ New group of these {ids.length} stars</button>
      <h4>The stars themselves</h4>
      <label>Type<select value={cls ?? ''} onChange={(e) => e.target.value && up({ cls: e.target.value })} data-testid="bulk-type">{cls === null && <option value="">(mixed)</option>}{STAR_CLASSES.map((c) => <option key={c} value={c}>{STAR_CLASS_SHORT[c]}</option>)}</select></label>
      <div className="buttons">
        <button disabled={locked === stars.length} onClick={() => up({ locked: true })} data-testid="bulk-lock">Lock in place</button>
        <button disabled={locked === 0} onClick={() => up({ locked: false })} data-testid="bulk-unlock">Unlock{locked ? ` (${locked})` : ''}</button>
      </div>
      <h4>Grow the selection</h4>
      {/* (starmap-129, -101) One line, the usual number box, and the same words as the menu's. */}
      <div className="row plain grow-row">
        <span className="grow">Select the stars within</span>
        <NumberField min={1} max={100} step={1} value={range} onCommit={(n) => setRange(Math.max(1, Math.min(100, Math.round(n))))} testId="grow-range" /> ly
        <button onClick={() => { const n = growSelection(range); s.toast(n ? `${n} more ${n === 1 ? 'star' : 'stars'} selected.` : `No other star lies within ${range} light-years of the selection.`); }} data-testid="grow-selection">Select</button>
      </div>
      <button className="danger" onClick={() => s.execute((w) => cmd.deleteStars(w, ids))} data-testid="bulk-delete">Delete these {stars.length} stars</button>
    </div>
  );
}

function GroupPanel({ group }: { group: StarGroup }) {
  const s = useStore();
  const scene = s.scene;
  const focusKey = useFocusRequest();
  const up = (patch: Parameters<typeof cmd.updateStarGroup>[2]) => s.execute((w) => cmd.updateStarGroup(w, group.id, patch));
  const members = scene.stars.filter((x) => group.members.has(x.id));
  return (
    <div className="panel" data-testid="group-panel">
      <h3><span className="swatch big" style={{ background: group.color }} /> {group.name}</h3>
      <label>Name<TextField key={group.id} value={group.name} onCommit={(name) => up({ name })} testId="group-name" focusKey={focusKey} /></label>
      <label>Colour<input type="color" value={group.color} onChange={(e) => up({ color: e.target.value })} data-testid="group-colour" /></label>
      <h4>How its stars are marked</h4>
      <label className="check"><input type="checkbox" checked={group.style.ring} onChange={(e) => up({ ring: e.target.checked })} data-testid="group-ring" /> A ring in the group's colour</label>
      <label className="check" title="These stars are named before ordinary stars when names compete for room"><input type="checkbox" checked={group.style.named} onChange={(e) => up({ named: e.target.checked })} data-testid="group-named" /> Their names take priority</label>
      <label className="check"><input type="checkbox" checked={group.visible} onChange={(e) => up({ visible: e.target.checked })} data-testid="group-visible" /> Show these marks on the map</label>
      <label className="check" title="Whoever holds these stars, the part of their territory round them is marked off with a thin line and this group's name: a province, a march, a fleet district. Seen in Territory mode.">
        <input type="checkbox" checked={group.style.sector} onChange={(e) => up({ sector: e.target.checked })} data-testid="group-sector" /> A sector: a named part of its holder's territory
      </label>
      <h4>{members.length} {members.length === 1 ? 'star' : 'stars'}</h4>
      <div className="buttons">
        <button disabled={!members.length} onClick={() => s.selectStars(members.map((x) => x.id))} data-testid="group-select">Select its stars</button>
        <button onClick={() => s.set({ starTool: 'group', brushGroupId: group.id })} title="Click or drag across stars on the map to put them in this group" data-testid="group-brush">Paint with the Group brush</button>
      </div>
      <div className="list">
        {members.slice(0, 200).map((x) => (
          <div key={x.id} className="row" onClick={() => s.selectStars([x.id])} data-testid="group-member">
            <span className="dot" style={{ background: STAR_COLOURS[x.cls] }} />{x.name}
            <button className="small hover-x" title="Take this star out of the group" aria-label="Remove" onClick={(e) => { e.stopPropagation(); s.execute((w) => cmd.setStarGroupMembers(w, group.id, [x.id], false)); }}>×</button>
          </div>
        ))}
        {members.length > 200 && <div className="muted pad">…and {members.length - 200} more.</div>}
        {!members.length && <div className="muted">Empty. Paint stars into it with the Group brush, or select stars and use the Groups section of their panel.</div>}
      </div>
      <button className="danger" onClick={() => s.execute((w) => cmd.deleteStarGroup(w, group.id))} title="The stars stay; only the group goes" data-testid="group-delete">Delete this group</button>
    </div>
  );
}

/** Nothing selected: the map itself, and how to begin. */
function MapPanel() {
  const s = useStore();
  const scene = s.scene;
  const space = s.world!.get('map_space', s.spaceId)!;
  const cfg = starMapSettings(space)!;
  const things = useThings();
  const count = (v: number) => scene.stars.filter((x) => x.visibility === v).length;
  const dimmed = count(1), hidden = count(2);
  const ranked = (r: number) => scene.stars.filter((x) => x.rank === r).length;
  return (
    <div className="panel" data-testid="map-panel">
      <h3>{space.name}</h3>
      <div className="stat column" data-testid="map-summary">
        <div><b>{scene.stars.length.toLocaleString()}</b> {scene.stars.length === 1 ? 'star' : 'stars'}{dimmed || hidden ? ` (${[dimmed ? `${dimmed} dimmed` : '', hidden ? `${hidden} hidden` : ''].filter((t) => t).join(', ')})` : ''}</div>
        <div>{ranked(2)} {ranked(2) === 1 ? 'capital' : 'capitals'} · {ranked(1)} major · {scene.groups.length} {scene.groups.length === 1 ? 'group' : 'groups'}</div>
        <div>{things.routes.length} {things.routes.length === 1 ? 'route' : 'routes'} · {things.places.length} {things.places.length === 1 ? 'place' : 'places'} · {things.regions.length} {things.regions.length === 1 ? 'region' : 'regions'}</div>
        <div className="muted" data-testid="map-reach">Reaches {cfg.radiusLy} light-years from {scene.centre ? centreName(scene) : 'its centre'}{isGalacticOrientation(cfg.frame) ? (scene.hasReal ? '; the galactic centre is at the top' : '') : `; turned${scene.hasReal ? ', so the compass shows the way to the galactic centre' : ''}`}.</div>
      </div>
      {/* (starmap-65) Once the map has stars, its list's four buttons fold into one "Star list ▾". */}
      <details className="list-menu star-list-menu" open={scene.stars.length === 0 || undefined} data-testid="star-list-menu">
        <summary className="button-like">Star list ▾</summary>
        <div className="popover column">
          <button onClick={() => s.set({ dialog: 'add-stars' })} data-testid="add-stars">Add stars…</button>
          <button onClick={() => s.set({ dialog: 'import-stars' })} title="Stars from a spreadsheet: a CSV or Excel file, or cells copied from one" data-testid="import-stars">Import a star list…</button>
          <button onClick={() => s.set({ dialog: 'reframe' })} title="Put another star at the centre, or turn and tilt the map's plane" data-testid="reframe">Centre and direction…</button>
          <button onClick={() => saveStarList(s.world!, s.spaceId, space.name)} title="Every star of this map as a spreadsheet (CSV), in the form the importer reads" data-testid="export-stars">Save the star list</button>
        </div>
      </details>
      <label title={`How far the map reaches from its centre, from ${STAR_MAP_MIN_RADIUS_LY} to ${STAR_MAP_MAX_RADIUS_LY} light-years. It cannot be smaller than its furthest star.`}>The map reaches (light-years)
        <NumberField value={cfg.radiusLy} min={STAR_MAP_MIN_RADIUS_LY} max={STAR_MAP_MAX_RADIUS_LY} step={5} onCommit={(n) => s.execute((w) => cmd.setStarMapOptions(w, space.id, { radiusLy: n }))} testId="star-radius" />
      </label>
      {/* (starmap-64) The title is typed in one place, where its look is set. */}
      <button className="link" onClick={() => { s.setStarMode('style'); s.set({ selection: null, styleCat: 'legend' }); }} data-testid="map-title-link">{cfg.title ? <>Title “{cfg.title}”: change it in Style ›</> : 'Give the map a title: Style › Legend and titles ›'}</button>
      {/* (starmap-23) Once the map has stars, the steps fold behind their heading. */}
      <details className="more-fold" open={scene.stars.length === 0 || undefined} data-testid="stars-how">
        <summary>Working with stars</summary>
        <ol className="steps">
          <li><b>Click</b> a star to select it; its name, rank, groups and notes open here.</li>
          <li><b>Shift+drag</b> across the map, or use the list's search and filters, to select many and change them together.</li>
          <li><b>Right-click</b> a star for the quick menu.</li>
          <li>Press <span className="kbd">{keyWords('Ctrl+F')}</span> to find any star, group, power, tool or command by name.</li>
        </ol>
        <p className="muted">Stars are the same on every date. Who holds them, and how that changes, is drawn in <b>Territory</b> mode.</p>
      </details>
    </div>
  );
}
