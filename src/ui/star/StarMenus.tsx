// The star-map workspace's two quick ways in: the right-click menu on the map, and the search box
// (Ctrl+K) that finds any star, group, power, tool or command.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, store, type StarMode, type StarTool, type Tool } from '../store.ts';
import { STAR_RANKS, STAR_VISIBILITY, type Star } from '../../world-model/stars.ts';
import { in3D } from '../../render-engine/camera.ts';
import { STAR_TOOLS, addStarAt, filterStars, growSelection, newGroup, placeAt, textAt, wrapRegion } from './tools.ts';
import { STAR_MODES, powersOf } from './StarPanels.tsx';
import { TERRITORY_TOOLS, zonesOf, newEntity } from './territory.ts';
import { borderSettings } from '../../star-borders/settings.ts';
import * as cmd from '../../domain/commands.ts';
import { routeScene, routeTypesOf, routeTypeName, routeTitle, PLACE_KINDS, REGION_KINDS } from '../../world-model/routes.ts';
import { starMapSettings } from '../../world-model/star-map.ts';
import { saveStarList } from './ImportStars.tsx';
import { helpTextsOn, setHelpTexts } from '../help.ts';
import { Icon } from '../components/Icon.tsx';

/** The menu opened by right-clicking the map: actions for the star under the pointer (or the whole selection it belongs to), or for the empty place. */
export function StarContextMenu() {
  const s = useStore();
  const ref = useRef<HTMLDivElement | null>(null);
  const m = s.contextMenu!;
  const scene = s.scene;
  const star = m.starId ? scene.byId.get(m.starId) ?? null : null;
  const close = () => s.set({ contextMenu: null });
  useEffect(() => {
    // Keep the menu inside the map: flip it up or left when it would run off the edge.
    const el = ref.current, wrap = el?.parentElement;
    if (!el || !wrap) return;
    const over = (v: number, size: number, room: number) => (v + size > room ? Math.max(4, v - size) : v);
    el.style.left = `${over(m.x, el.offsetWidth, wrap.clientWidth)}px`;
    el.style.top = `${over(m.y, el.offsetHeight, wrap.clientHeight)}px`;
  });
  // A right-click on one of several selected stars acts on all of them.
  const ids = star ? (s.starIds.includes(star.id) && s.starIds.length > 1 ? s.starIds : [star.id]) : [];
  const many = ids.length > 1;
  const who = many ? `${ids.length} stars` : star?.name ?? '';
  const act = (fn: () => void) => () => { fn(); close(); };
  const toStars = () => { if (s.starMode !== 'stars') s.setStarMode('stars'); };
  const stars = ids.map((id) => scene.byId.get(id)).filter((x): x is Star => !!x);
  // (starmap-29) With a finished route chosen, a star is put in as a stop in the middle of it (where it adds least).
  const routeSel = s.selection?.kind === 'route' ? routeScene(s.world!, s.spaceId).routeById.get(s.selection.id) : undefined;
  const addStop = star && routeSel && routeSel.stops.length >= 2 && !routeSel.stops.some((st) => 'star' in st && st.star === star.id) ? {
    name: routeTitle(routeSel, scene.byId),
    run: () => {
      const pts = routeSel.stops.map((st) => ('star' in st ? scene.byId.get(st.star) ?? { x: 0, y: 0 } : st));
      let best = 1, cost = Infinity;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        const c = Math.hypot(star.x - a.x, star.y - a.y) + Math.hypot(star.x - b.x, star.y - b.y) - Math.hypot(b.x - a.x, b.y - a.y);
        if (c < cost) { cost = c; best = i; }
      }
      const stops = [...routeSel.stops.slice(0, best), { star: star.id }, ...routeSel.stops.slice(best)];
      s.execute((w) => cmd.updateRoute(w, routeSel.id, { stops }));
    },
  } : null;
  const all = <K extends 'rank' | 'visibility'>(k: K, v: number) => stars.length > 0 && stars.every((x) => x[k] === v);
  return (
    <div className="ctx-menu" ref={ref} style={{ left: m.x, top: m.y }} data-testid="star-menu" onContextMenu={(e) => e.preventDefault()}>
      {star ? <>
        <div className="ctx-head">{who}</div>
        {!many && <button onClick={act(() => { toStars(); s.selectStars([star.id]); s.set({ focusName: s.focusName + 1 }); })} data-testid="menu-rename">Rename…</button>}
        <div className="ctx-row"><span>Rank</span>
          <div className="seg">{STAR_RANKS.map((r, i) => <button key={r} className={all('rank', i) ? 'on' : ''} onClick={act(() => s.execute((w) => cmd.updateStars(w, ids, { rank: i })))} data-testid={`menu-rank-${i}`}>{r}</button>)}</div>
        </div>
        <div className="ctx-row"><span>Show as</span>
          <div className="seg">{STAR_VISIBILITY.map((r, i) => <button key={r} className={all('visibility', i) ? 'on' : ''} onClick={act(() => s.execute((w) => cmd.updateStars(w, ids, { visibility: i })))} data-testid={`menu-vis-${i}`}>{r}</button>)}</div>
        </div>
        <div className="ctx-sep" />
        <div className="ctx-label">Groups</div>
        {scene.groups.map((g) => {
          const inAll = ids.every((id) => g.members.has(id));
          return (
            <button key={g.id} onClick={act(() => s.execute((w) => cmd.setStarGroupMembers(w, g.id, ids, !inAll)))} data-testid="menu-group">
              <span className="tick">{inAll && <Icon name="check" size={12} />}</span><span className="swatch" style={{ background: g.color }} /> {g.name}
            </button>
          );
        })}
        <button onClick={act(() => { toStars(); newGroup(ids); })} data-testid="menu-new-group"><span className="tick">+</span> New group of {many ? 'these stars' : 'this star'}…</button>
        <div className="ctx-sep" />
        {!many && <button onClick={act(() => { toStars(); s.set({ starTool: 'route', routeDraft: [{ star: star.id }], measure: [] }); })} data-testid="menu-route">Start a route here</button>}
        {!many && <button onClick={act(() => { toStars(); s.set({ starTool: 'place', measure: [], routeDraft: [] }); placeAt({ starId: star.id }); })} data-testid="menu-place">Put a place here</button>}
        {!many && addStop && <button onClick={act(addStop.run)} title="The star goes in where it lengthens the route least" data-testid="menu-route-stop">Add as a stop of “{addStop.name}”</button>}
        {!many && <button onClick={act(() => { toStars(); s.set({ starTool: 'measure', measure: [{ starId: star.id }], routeDraft: [] }); })}>Measure from here</button>}
        {many && <button onClick={act(() => { toStars(); s.set({ dialog: 'network' }); })} data-testid="menu-network">Join these stars with routes…</button>}
        {many && <button onClick={act(() => { toStars(); wrapRegion(ids); })} data-testid="menu-wrap">Make a region round these stars</button>}
        <button onClick={act(() => { toStars(); s.selectStars(ids, 'replace'); const n = growSelection(s.starNeighbourRange || 8); s.toast(n ? `${n} more ${n === 1 ? 'star' : 'stars'} within ${s.starNeighbourRange || 8} light-years selected.` : `No other star lies within ${s.starNeighbourRange || 8} light-years.`); })} data-testid="menu-near">
          Select the stars within {s.starNeighbourRange || 8} light-years
        </button>
        {!many && <button onClick={act(() => s.centreOn(star))}>Centre the view here</button>}
        {/* (starmap-68) The rare ones under "More ▸" at the bottom. */}
        <details className="ctx-more" data-testid="menu-more">
          <summary>More <Icon name="right" size={12} /></summary>
          {!many && <button onClick={act(() => { toStars(); s.selectStars([star.id]); s.set({ dialog: 'reframe' }); })} title="Re-centre the whole map on this star: distances are then measured from it" data-testid="menu-make-centre">Make this the centre of the map…</button>}
          {many && <button onClick={act(() => { toStars(); s.set({ dialog: 'reframe' }); })} title="Lay the map's plane through these stars, or re-centre it" data-testid="menu-reframe">Lay the map flat through these stars…</button>}
        </details>
        <div className="ctx-sep" />
        <button className="danger-item" onClick={act(() => s.execute((w) => cmd.deleteStars(w, ids)))} data-testid="menu-delete">Delete {many ? who : 'this star'}</button>
      </> : <>
        {m.at && <button onClick={act(() => { toStars(); addStarAt(m.at![0], m.at![1]); })} data-testid="menu-add">Add a star here</button>}
        {m.at && <button onClick={act(() => { toStars(); s.set({ starTool: 'text' }); textAt(m.at![0], m.at![1]); })} data-testid="menu-text">Write text here</button>}
        {/* (starmap-67) A place or a region can be begun from empty space too. */}
        {m.at && <button onClick={act(() => { toStars(); s.set({ starTool: 'place', measure: [], routeDraft: [] }); placeAt({ x: m.at![0], y: m.at![1] }); })} data-testid="menu-place-here">Put a place here</button>}
        {m.at && <button onClick={act(() => { toStars(); s.set({ starTool: 'region', measure: [], routeDraft: [], regionStars: [], regionDraft: [[m.at![0], m.at![1]]] }); })} data-testid="menu-region-here">Start a region here</button>}
        <button onClick={act(() => { toStars(); s.selectStars(filterStars(scene, s.starFilter).filter((x) => x.visibility !== 2 || s.showHiddenStars).map((x) => x.id)); })}>Select every star in the list</button>
        {s.starIds.length > 0 && <button onClick={act(() => s.set({ selection: null }))}>Clear the selection</button>}
        <button onClick={act(() => s.goHome())}>Show the whole map</button>
      </>}
    </div>
  );
}

interface Found { key: string; kind: string; title: string; detail?: string; swatch?: string; run: () => void }

/** Everything the search box can find for the words typed, best matches first. */
function search(text: string): Found[] {
  const s = store;
  const w = s.world!;
  const scene = s.scene;
  const q = text.trim().toLowerCase();
  const out: Array<Found & { score: number }> = [];
  // A match at the start of a name beats one at the start of a word, which beats one anywhere.
  const score = (name: string): number => {
    const n = name.toLowerCase();
    if (!q) return 1;
    if (n === q) return 100;
    if (n.startsWith(q)) return 60;
    if (n.split(/[\s\-']+/).some((part) => part.startsWith(q))) return 40;
    return n.includes(q) ? 20 : 0;
  };
  const push = (f: Found, sc: number) => { if (sc > 0) out.push({ ...f, score: sc }); };
  const mode = (id: StarMode | 'shots', name: string) => push({ key: `mode-${id}`, kind: 'Mode', title: `Go to ${name}`, run: () => (id === 'shots' ? s.set({ mode: 'present' }) : s.setStarMode(id)) }, score(name) || score(`mode ${name}`));
  for (const m of STAR_MODES) mode(m.id, m.name);
  mode('shots', 'Shots');
  for (const t of STAR_TOOLS) push({ key: `tool-${t.id}`, kind: 'Tool', title: t.name, detail: `Stars mode · key ${t.key}`, run: () => { s.setStarMode('stars'); s.set({ starTool: t.id as StarTool }); } }, score(t.name) || (q.length > 2 ? score(`tool ${t.name}`) : 0));
  for (const t of TERRITORY_TOOLS) push({ key: `ttool-${t.id}`, kind: 'Tool', title: t.name, detail: `Territory mode · key ${t.key}`, run: () => { s.setStarMode('territory'); s.set({ tool: t.id as Tool }); } }, t.id === 'select' || t.id === 'measure' ? 0 : score(t.name) || (q.length > 2 ? score(`tool ${t.name}`) : 0));
  const command = (key: string, title: string, run: () => void, words = '') => push({ key, kind: 'Command', title, run }, Math.max(score(title), ...words.split(',').map((x) => (x ? score(x.trim()) : 0))));
  command('gen', 'Add stars…', () => s.set({ dialog: 'add-stars' }), 'add stars,new stars,random,real stars');
  command('import', 'Import a star list…', () => s.set({ dialog: 'import-stars' }), 'spreadsheet,csv,excel,xlsx,import,list');
  command('reframe', 'Centre and direction…', () => s.set({ dialog: 'reframe' }), 're-centre,recentre,centre,center,turn,rotate,tilt,plane,orientation');
  command('see', in3D(s.camera) ? 'See the flat map' : 'See the map in 3D', () => s.seeStars(!in3D(s.camera)), '3d,view,tilt view,flat,map,depth,space');
  command('save-list', 'Save the star list', () => saveStarList(w, s.spaceId, w.get('map_space', s.spaceId)?.name ?? 'Star map'), 'spreadsheet,csv,excel,export,save,list');
  command('group', 'New group', () => { s.setStarMode('stars'); newGroup(s.starIds); }, 'group');
  command('hidden', s.showHiddenStars ? 'Stop showing hidden stars as ghosts' : 'Show hidden stars as ghosts', () => s.set({ showHiddenStars: !s.showHiddenStars }), 'hidden,ghosts');
  const b = borderSettings(w.get('layer', s.layerId));
  const territory = (then: () => void) => () => { s.setStarMode('territory'); then(); };
  command('power', 'New power', territory(() => { if (newEntity('New power', 'polity')) s.set({ tool: 'claim', focusName: s.focusName + 1 }); }), 'power,country,empire,faction,nation');
  command('zone', 'New neutral zone', territory(() => { if (newEntity('Neutral zone', 'zone')) s.set({ focusName: s.focusName + 1 }); }), 'zone,neutral,demilitarised');
  command('alliance', 'New alliance', territory(() => {
    const taken = new Set(b.alliances.map((a) => a.name.toLowerCase()));
    let name = 'New alliance';
    for (let i = 2; taken.has(name.toLowerCase()); i++) name = `New alliance ${i}`;
    const id = s.execute((wd) => cmd.createAlliance(wd, s.layerId, name));
    if (id) s.set({ selection: { kind: 'alliance', id }, focusName: s.focusName + 1 });
  }), 'alliance,pact,federation,bloc');
  command('borders', 'Borders of this map', territory(() => s.set({ selection: null, tool: 'select' })), 'borders,reach,roundness,bridging,gap,known space');
  command('when-setup', 'Claims: set up / correct', territory(() => s.set({ claimWhen: 'setup' })), 'set up,correct');
  command('when-change', 'Claims: change on this date', territory(() => s.set({ claimWhen: 'change' })), 'change on,conquest,annex');
  command('home', 'Show the whole map', () => s.goHome(), 'home,zoom out,fit');
  command('world', 'New map…', () => s.set({ dialog: 'new-world' }), 'new map');
  // (D500, starmap-26) The switch for every help text: on, all shown in full again; off, each folded to its small ?.
  command('help-texts', helpTextsOn() ? 'Fold the help texts (each to its ?)' : 'Show help texts', () => { setHelpTexts(!helpTextsOn()); s.set({}); }, 'help,hints,explanations,tips');
  // (starmap-19) The app's own windows, as in the studios' menus.
  command('settings', 'Settings…', () => s.set({ dialog: 'settings' }), 'preferences,options');
  command('shortcuts', 'Keyboard shortcuts', () => s.set({ dialog: 'shortcuts' }), 'keys,keyboard,hotkeys');
  command('getting-started', 'Getting started', () => s.set({ dialog: 'getting-started' }), 'help,tour,first steps,how to');
  command('sources', 'Data sources and credits', () => s.set({ dialog: 'data-sources' }), 'credits,licence');
  for (const g of scene.groups) push({ key: g.id, kind: 'Group', title: g.name, detail: `${g.members.size} ${g.members.size === 1 ? 'star' : 'stars'}`, swatch: g.color, run: () => { s.setStarMode('stars'); s.set({ selection: { kind: 'starGroup', id: g.id }, starList: 'groups' }); } }, score(g.name) + 2);
  for (const e of powersOf(w)) push({ key: e.id, kind: 'Power', title: e.name, swatch: e.color, run: () => { s.setStarMode('territory'); s.set({ selection: { kind: 'entity', id: e.id }, paintValue: e.id }); } }, score(e.name) + 2);
  for (const e of zonesOf(w)) push({ key: e.id, kind: 'Neutral zone', title: e.name, swatch: e.color, run: () => { s.setStarMode('territory'); s.set({ selection: { kind: 'entity', id: e.id }, paintValue: e.id }); } }, score(e.name) + 1);
  for (const a of b.alliances) push({ key: a.id, kind: 'Alliance', title: a.name, swatch: a.color, run: () => { s.setStarMode('territory'); s.set({ selection: { kind: 'alliance', id: a.id } }); } }, score(a.name) + 1);
  for (const l of b.lines) push({ key: l.id, kind: 'Treaty line', title: l.name, run: () => { s.setStarMode('territory'); s.set({ selection: { kind: 'treaty', id: l.id } }); } }, q ? score(l.name) : 0);
  // Routes, places and regions of this map.
  const things = routeScene(w, s.spaceId), types = routeTypesOf(starMapSettings(w.get('map_space', s.spaceId))?.routeTypes ?? []);
  const look = (sel: { kind: 'route' | 'place' | 'region'; id: string }, list: 'routes' | 'places') => () => { s.setStarMode('stars'); s.set({ selection: sel, starList: list }); };
  command('network', 'Join stars with routes…', () => { s.setStarMode('stars'); s.set({ dialog: 'network' }); }, 'network,lanes,connect,join,web');
  for (const r of things.routes) {
    const title = routeTitle(r, scene.byId);
    push({ key: r.id, kind: routeTypeName(types, r.type), title, detail: `${r.stops.length} stops`, run: look({ kind: 'route', id: r.id }, 'routes') }, Math.max(score(title), q ? score(routeTypeName(types, r.type)) - 10 : 0) + 1);
  }
  for (const p of things.places) {
    const title = p.kind === 'text' ? p.text : p.name || (PLACE_KINDS.find((k) => k[0] === p.kind)?.[1] ?? 'Place');
    push({ key: p.id, kind: PLACE_KINDS.find((k) => k[0] === p.kind)?.[1] ?? 'Place', title, run: look({ kind: 'place', id: p.id }, 'places') }, q ? score(title) + 1 : 0);
  }
  for (const r of things.regions) push({ key: r.id, kind: REGION_KINDS.find((k) => k[0] === r.kind)?.[1] ?? 'Region', title: r.name || 'Unnamed region', run: look({ kind: 'region', id: r.id }, 'places') }, q ? score(r.name) + 1 : 0);
  if (q) {
    for (const st of scene.stars) {
      const sc = Math.max(score(st.name), st.original !== st.name ? score(st.original) - 5 : 0, st.designation ? score(st.designation) - 8 : 0);
      if (sc <= 0) continue;
      const also = [st.original !== st.name ? st.original : '', st.designation].filter((t) => t).join(' · ');
      out.push({
        key: st.id, kind: 'Star', title: st.name, detail: `${also ? `${also} · ` : ''}${st.distance.toFixed(1)} ly out${st.visibility === 2 ? ' · hidden' : ''}`, score: sc + st.rank * 3 + (st.numbered ? -3 : 0),
        run: () => { s.setStarMode('stars'); s.selectStars([st.id]); s.centreOn(st, 1.5); },
      });
    }
  }
  // (starmap-81) With nothing typed: what was used last first, then the common things, not a long A to Z list.
  if (!q) {
    const used = usedLast();
    for (const f of out) {
      const i = used.indexOf(f.key);
      f.score = i >= 0 ? 200 - i : COMMON.has(f.key) ? 50 : f.kind === 'Power' || f.kind === 'Group' ? 5 : 1;
    }
  }
  return out.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, 14);
}

const COMMON = new Set(['gen', 'network', 'mode-stars', 'mode-territory', 'mode-style', 'mode-shots', 'home', 'tool-add', 'ttool-claim', 'reframe']);
const USED_KEY = 'mapmaker.starFindUsed';
function usedLast(): string[] { try { const v = JSON.parse(localStorage.getItem(USED_KEY) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }
function noteUsed(key: string): void { try { localStorage.setItem(USED_KEY, JSON.stringify([key, ...usedLast().filter((k) => k !== key)].slice(0, 6))); } catch { /* storage may be unavailable */ } }

/** The search box: type a few letters of anything, press Enter. */
export function Palette() {
  const s = useStore();
  const [text, setText] = useState('');
  const [at, setAt] = useState(0);
  // Searching reads the project as it is now; the box is open only briefly, so once per keystroke is plenty.
  const found = useMemo(() => search(text), [text, s.world?.revision]);
  const close = () => s.set({ palette: false });
  const run = (f: Found | undefined) => { if (!f) return; noteUsed(f.key); close(); f.run(); };
  useEffect(() => setAt(0), [text]);
  return (
    <div className="palette-back" onMouseDown={(e) => e.target === e.currentTarget && close()} data-testid="palette">
      <div className="palette">
        <input autoFocus value={text} placeholder="Find a star, power, tool…" data-testid="palette-input"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // (Ctrl+K, which opened the finder, shuts it too: while it is open the keys are its own, D497.)
            if (e.key === 'Escape' || ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'k' || e.key.toLowerCase() === 'f'))) { e.preventDefault(); close(); }
            if (e.key === 'ArrowDown') { e.preventDefault(); setAt((i) => Math.min(found.length - 1, i + 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setAt((i) => Math.max(0, i - 1)); }
            if (e.key === 'Enter') { e.preventDefault(); run(found[at]); }
          }} />
        <div className="palette-list">
          {found.map((f, i) => (
            <div key={f.key} className={`palette-row ${i === at ? 'on' : ''}`} onMouseEnter={() => setAt(i)} onMouseDown={(e) => { e.preventDefault(); run(f); }} data-testid="palette-row">
              <span className="kind">{f.kind}</span>
              {f.swatch && <span className="swatch" style={{ background: f.swatch }} />}
              <span className="title">{f.title}</span>
              {f.detail && <span className="muted"> {f.detail}</span>}
            </div>
          ))}
          {!found.length && <div className="muted pad">Nothing found for “{text}”.</div>}
        </div>
        <div className="palette-foot muted">↑ ↓ to choose · Enter to go · Esc to close</div>
      </div>
    </div>
  );
}
