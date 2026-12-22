// The search box (top bar) and the data export dialog (Stage 4).
import { chapterToShow } from '../chapter.ts';
import { lastChoices, keepChoices, loadCountries } from './AddCountries.tsx';
import { loadPlaces } from './Cities.tsx';
import { basemapSourceOf } from '../../world-model/world-settings.ts';
import { keyWords } from '../keys.ts';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useStore, store } from '../store.ts';
import { Api } from '../api.ts';
import { search, fold, type SearchResult } from '../../domain/search.ts';
import { mapGeoJSON, eventsCSV, entitiesCSV, relationsCSV, featuresCSV, isoDate, type RealCoords } from '../../domain/data-export.ts';
import { type Instant, compare, fromStore } from '../../core-time/index.ts';
import { isFeatureKind } from '../../render-engine/feature-style.ts';
import { DateField, fmt } from '../inputs.tsx';
import { spaceSettingsOf, calendarOfSpace } from '../../world-model/world-settings.ts';
import { flatOf, radiusOf, thingsOf, lonLatOfPlan, type Thing } from '../../domain/flat.ts';
import { planXform, viewBox } from '../../render-engine/flat-draw.ts';
import { shownMapView } from './MapView.tsx';
import { flatGltf, UNKNOWN_HEIGHT } from '../../domain/flat-3d.ts';
import { flatOsm } from '../../domain/flat-osm.ts';
import { flatLayers } from '../../domain/flat-gpkg.ts';
import { realPlace, lonLatText } from '../../domain/map-place.ts';
import { spaceScene } from '../../space/scene.ts';
import { findStars, solarKind, type Star } from '../../space/catalogue.ts';
import { cameraToBody } from '../../space/space-view.ts';
import { exoplanetsNow, planetSize } from '../../space/exoplanets.ts';
import { useEscapeCloses } from '../shell/DialogFrame.tsx';
import { COMMANDS, canRun, type Command } from '../commands.ts';
import { toolsFor } from '../tools.ts';
import type { AppStore } from '../store.ts';
import { Icon } from './Icon.tsx';
import { noteAnswers, noteGlimpse, writtenAt, type PlanNote } from '../../domain/plan.ts';
import { openNote, planNow } from '../plan/plan.ts';
import { planning } from '../plan/turn.ts';

function presentResult(r: SearchResult): void {
  const s = store, w = s.world!, e = s.engine!;
  const frameAt = (lon: number, lat: number) => {
    const cam = s.presentCamera ?? s.camera;
    s.set({ presentCamera: { ...cam, lon, lat, zoom: Math.max(cam.zoom, 2) }, playing: false });
  };
  if (r.kind === 'event') {
    s.set({ selection: { kind: 'event', id: r.id } });
    s.toast('Chosen: + Shot makes a shot of this event, from its first day to its last.');
    return;
  }
  if (r.kind === 'entity' || r.kind === 'relation') {
    const id = r.kind === 'entity' ? r.id : w.get('relation', r.id)?.a;
    const at = id ? e.charactersAt(s.spaceId, s.time).find((c) => c.entity === id) : undefined;
    if (at) frameAt(at.lon, at.lat);
    else if (id) s.toast('Not on this map at this frame’s date.');
    return;
  }
  if (r.kind === 'feature') {
    const f = w.get('feature', r.id);
    const shape = f ? e.featuresAt(f.layer_id, s.time).find((x) => x.feature === r.id)?.parts ?? null : null;
    if (!shape?.[0]?.length) { s.toast('Not on this map at this frame’s date.'); return; }
    let x = 0, y = 0, n = 0;
    for (const p of shape) for (let i = 0; i + 1 < p.length; i += 2) { x += p[i]; y += p[i + 1]; n++; }
    frameAt(((x / n + 540) % 360) - 180, y / n);
  }
}

/** Go to what was found: choose it, and bring the date and the view to where it can be seen. */
export function goToResult(r: SearchResult): void {
  const s = store, w = s.world!, e = s.engine!;
  // (D528, present-30) On the Shots or Export page the search stays there: a place frames the preview, an event is
  // chosen (+ Shot then takes its dates); nothing sends the user out to the History page.
  if (r.kind === 'map') { if (s.world?.get('map_space', r.id)) { s.set({ mode: 'world' }); s.openMap(r.id); } return; }
  if (s.mode === 'present') { presentResult(r); return; }
  if (r.kind === 'entity') {
    s.set({ selection: { kind: 'entity', id: r.id }, mode: 'world' });
    const ent = w.get('entity', r.id);
    if (ent?.type_id === 'character' || ent?.type_id === 'settlement') {
      let at = e.charactersAt(s.spaceId, s.time).find((c) => c.entity === r.id);
      if (!at) {
        // Not on this map at this date: to its first place.
        const track = e.characterTrack(s.spaceId, r.id);
        const first = track.find((x) => !x.off);
        if (first) { if (first.t.day !== -Infinity) s.setTime(first.t); at = { entity: r.id, lon: first.lon, lat: first.lat, moving: false }; }
      }
      if (at) s.setCamera({ ...s.camera, lon: at.lon, lat: at.lat, zoom: Math.max(s.camera.zoom, 2) });
    }
    return;
  }
  if (r.kind === 'feature') {
    const f = w.get('feature', r.id);
    const layer = f ? w.get('layer', f.layer_id) : undefined;
    if (!f || !layer) return;
    if (layer.space_id !== s.spaceId) s.set({ spaceId: layer.space_id, layerId: w.all('layer').find((l) => l.space_id === layer.space_id && l.kind === 'partition')?.id ?? '' });
    let shape = e.featuresAt(f.layer_id, s.time).find((x) => x.feature === r.id)?.parts ?? null;
    if (!shape) {
      const first = e.featureHistory(r.id).find((x) => x.parts);
      if (first) { if (first.t.day !== -Infinity) s.setTime(first.t); shape = first.parts; }
    }
    s.set({ selection: { kind: 'feature', id: r.id }, mode: 'world' });
    if (shape?.[0]?.length) {
      let x = 0, y = 0, n = 0;
      for (const p of shape) for (let i = 0; i + 1 < p.length; i += 2) { x += p[i]; y += p[i + 1]; n++; }
      // (journeys-14, D553) Closed in on as well as brought to the middle.
      s.setCamera({ ...s.camera, lon: ((x / n + 540) % 360) - 180, lat: y / n, zoom: Math.max(s.camera.zoom, 3) });
    }
    return;
  }
  if (r.kind === 'event') {
    const ev = w.get('event', r.id);
    s.set({ selection: { kind: 'event', id: r.id }, mode: 'world' });
    chapterToShow(r.id);
    if (ev) s.setTime(fromStore(ev.start_day, ev.start_ms));
    return;
  }
  if (r.kind === 'relation') {
    const rel = w.get('relation', r.id);
    if (rel) s.set({ selection: { kind: 'entity', id: rel.a }, mode: 'world' });
    return;
  }
  const l = w.get('layer', r.id);
  if (!l) return;
  if (l.space_id !== s.spaceId) s.set({ spaceId: l.space_id });
  // (D518, journeys-6) The tool to draw on it is taken only where History's tools are: elsewhere the layer is chosen
  // and the tool in hand stays, so the next click on the map does not draw.
  if (isFeatureKind(l.kind)) s.set({ featureLayerId: l.id, mode: 'world', ...(s.pageNow() === 'history' && !planning() ? { tool: 'feature' as const } : {}) });
  else s.set({ layerId: l.id, mode: 'world' });
}

/** (shell-88) How many results show before 'Show all'. */
const FIRST_SHOWN = 10;
/** (shell-94) The last searches, kept on this computer. */
const RECENT_KEY = 'mapmaker.recentSearches';
const recentSearches = (): string[] => { try { const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 5) : []; } catch { return []; } };

export function SearchBox() {
  const s = useStore();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement | null>(null);
  const found = useMemo(() => (q.trim() && s.world ? search(s.world, s.engine, q, 200) : []), [q, s.world?.revision]);
  // On a map of space, its stars or planets too (D110, D113), after what the project holds.
  const settings = s.seenSpace(s.world?.get('map_space', s.spaceId));
  const stars = useMemo(() => {
    if (!settings || !q.trim()) return [];
    const scene = spaceScene(settings, s.time);
    if (!scene.cat) return [];
    const cat = scene.cat;
    const kind = (st: Star) => (st.kind ? st.kind[0].toUpperCase() + st.kind.slice(1) : '');
    const what = (st: Star) => scene.unit === 'au'
      ? (() => { const k = solarKind(st); return k[0].toUpperCase() + k.slice(1); })()
      : scene.middle ? `${kind(st) || 'Star system'}${st.id ? `, ${Math.round(st.dist).toLocaleString('en-GB')} light-years away` : ''}`
      : st.id === 0 ? 'The Sun' : `Star, ${st.dist.toFixed(1)} light-years`;
    // (words-141) A planet or moon on one line: "Moon · a moon of Earth".
    const out: Array<{ star: Star; title?: string; what: string; context: string }> = findStars(cat, q, 8).map((st) => (scene.unit === 'au' && st.alt ? { star: st, what: st.alt, context: '' } : { star: st, what: what(st), context: st.alt }));
    // Planets of other stars (D118), by name: choosing one chooses its star.
    if (settings.catalogue === 'nearby') {
      // (Every word asked for begins a word of the name: "proxima b" finds Proxima Centauri b.)
      const want = fold(q.trim()).split(/\s+/).filter(Boolean);
      for (const p of exoplanetsNow()?.planets ?? []) {
        const host = cat.byId.get(p.star), words = fold(p.name).split(/[\s-]+/);
        if (host && want.every((w) => words.some((x) => x.startsWith(w))) && out.length < 14) out.push({ star: host, title: p.name, what: `Planet of ${host.name}`, context: planetSize(p) });
      }
    }
    return out;
  }, [q, s.spaceId, settings?.catalogue, s.time.day]);
  // On a flat map, its named streets, parks and buildings too (flatcity-20): choosing one brings the view there.
  const space = s.world?.get('map_space', s.spaceId);
  const named = useMemo(() => {
    if (!s.world || !q.trim() || !flatOf(space)) return [];
    const want = fold(q.trim());
    return thingsOf(s.world, s.spaceId).filter((t) => t.name && fold(t.name).includes(want)).slice(0, 12);
  }, [q, s.spaceId, s.world?.revision]);
  
  // (session-15) On an Earth map, today's countries and cities too, from the app's own data: choosing one moves the map
  // there (nothing is added to the map).
  const earth = !!space && basemapSourceOf(space) === 'natural-earth';
  const [todayData, setTodayData] = useState<{ countries: Array<{ name: string; lon: number; lat: number; span: number }>; cities: Array<{ name: string; lon: number; lat: number; country: string }> } | null>(null);
  useEffect(() => {
    if (!earth || todayData || !q.trim()) return;
    void Promise.all([loadCountries().catch(() => []), loadPlaces().catch(() => [])]).then(([cs, ps]) => setTodayData({
      countries: cs.map((c) => {
        const big = c.polygons.map((p) => p[0] ?? []).sort((a, b) => b.length - a.length)[0] ?? [];
        let x0 = 180, x1 = -180, y0 = 90, y1 = -90;
        for (const [x, y] of big) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        return { name: c.name, lon: (x0 + x1) / 2, lat: (y0 + y1) / 2, span: Math.max(x1 - x0, y1 - y0) };
      }),
      cities: ps.map((p) => ({ name: p.name, lon: p.lon, lat: p.lat, country: p.country })),
    }));
  }, [earth, q]);
  const today = useMemo(() => {
    if (!earth || !todayData || !q.trim()) return [];
    const want = fold(q.trim()), starts = (n: string) => fold(n).startsWith(want);
    const cs = todayData.countries.filter((c) => starts(c.name)).slice(0, 4).map((c) => ({ today: { name: c.name, what: 'Country today', lon: c.lon, lat: c.lat, zoom: Math.max(1.5, Math.min(6, Math.log2(200 / Math.max(c.span, 1)))) } }));
    const ps = todayData.cities.filter((c) => starts(c.name)).slice(0, 5).map((c) => ({ today: { name: c.name, what: `City today, ${c.country}`, lon: c.lon, lat: c.lat, zoom: 6 } }));
    return [...cs, ...ps];
  }, [earth, todayData, q]);

  // (D667) The plan's notes too, from either side: the newest first; one chosen opens in Plan, at its date and place.
  const notes = useMemo(() => (q.trim() && open ? planNow().book.notes.filter((n) => noteGlimpse(n) && noteAnswers(n, q)).reverse() : []), [q, open]);
  // (starmap-47) Tools and commands by name too, as the star map's Find does: after the map's own things.
  const commands = useMemo(() => {
    const want = fold(q.trim()).split(/\s+/).filter(Boolean);
    if (!want.length) return [];
    const cmds = COMMANDS.filter((c) => (!c.visible || c.visible(store)) && canRun(c) && want.every((wd) => fold(c.name).includes(wd))).slice(0, 6);
    // (shell-34, D553) The map's tools by name too ("terrain", "pen"): taken in hand, in History where they are History's.
    const tools: Command[] = !planning() && s.world && s.spaceId && s.mode === 'world' && !s.onStarMap
      ? toolsFor(s.world, s.spaceId, 'history').concat(toolsFor(s.world, s.spaceId, 'map').filter((t) => !toolsFor(s.world!, s.spaceId, 'history').some((h) => h.id === t.id)))
        .filter((t) => want.every((wd) => fold(t.name).includes(wd))).slice(0, 4)
        .map((t) => ({ id: `tool-${t.id}`, name: t.name, shortcut: t.key, run: (st: AppStore) => st.takeTool({ tool: t.id }) }))
      : [];
    return [...cmds, ...tools].map((c) => ({ cmd: c }));
  }, [q, s.mode, s.spaceId]);
  // (shell-89) On a map of space its own stars, planets and moons come first, before what other maps hold.
  type Today = { name: string; what: string; lon: number; lat: number; zoom: number };
  const mixed: Array<{ r: SearchResult } | { thing: Thing } | { star: Star; title?: string; what: string; context: string } | { cmd: Command } | { today: Today } | { note: PlanNote }> = settings
    ? [...stars, ...named.map((thing) => ({ thing })), ...found.map((r) => ({ r })), ...commands]
    : [...named.map((thing) => ({ thing })), ...found.map((r) => ({ r })), ...stars, ...today, ...commands];
  // (In Plan the notes come first, in Work after the map's own things.)
  mixed.splice(planning() ? 0 : mixed.length - commands.length, 0, ...notes.map((note) => ({ note })));
  // (shell-35, D553) Under a small heading by kind (countries, cities, points on layers, events…), the kind of the best
  // match first; within a kind, the best match first. A city and a battle point of one name are under their own headings.
  const groupOf = (item: (typeof mixed)[number]): string => 'note' in item ? 'Notes' : 'today' in item ? 'Places today (the map goes there)' : 'thing' in item ? 'On this map' : 'cmd' in item ? (item.cmd.id.startsWith('tool-') ? 'Tools' : 'Commands') : 'star' in item ? 'In the sky'
    : item.r.kind === 'event' ? 'Events' : item.r.kind === 'layer' ? 'Layers' : item.r.kind === 'map' ? 'Maps' : item.r.kind === 'relation' ? 'Relationships'
    : item.r.kind === 'feature' ? (item.r.what.replace(/^\w+ on /, 'On ').replace(/^On (.*)$/, 'On the layer $1'))
    : /^city|capital|town/i.test(item.r.what) ? 'Cities' : /^character/i.test(item.r.what) ? 'Characters' : /^countr|faction|state/i.test(item.r.what) ? 'Countries' : item.r.what;
  const order: string[] = [];
  for (const it of mixed) { const g = groupOf(it); if (!order.includes(g)) order.push(g); }
  const all = order.flatMap((g) => mixed.filter((it) => groupOf(it) === g));
  // (shell-88) About ten, then 'Show all'.
  const [allShown, setAllShown] = useState(false);
  const results = allShown ? all : all.slice(0, FIRST_SHOWN);
  useEffect(() => { setAt(0); setAllShown(false); }, [q]);
  // (shell-112) The result in hand kept in sight as the arrows move it.
  const list = useRef<HTMLDivElement | null>(null);
  useEffect(() => { list.current?.querySelectorAll<HTMLElement>('[data-testid="search-result"]')[at]?.scrollIntoView({ block: 'nearest' }); }, [at]);
  // (shell-94) The last few searches, offered when the empty box is clicked.
  const [recent, setRecent] = useState<string[]>(recentSearches);
  const remember = () => { const t = q.trim(); if (!t) return; const next = [t, ...recent.filter((x) => x !== t)].slice(0, 5); setRecent(next); try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* storage may be unavailable */ } };
  // (shell-91) Where choosing one goes: another map, or another date.
  const whereTo = (r: SearchResult): string => {
    const w = s.world!;
    if (r.kind === 'feature') { const l = w.get('layer', w.get('feature', r.id)?.layer_id ?? ''); if (l && l.space_id !== s.spaceId) return `on ${w.get('map_space', l.space_id)?.name ?? 'another map'}`; }
    if (r.kind === 'event') { const ev = w.get('event', r.id); if (ev && Number.isFinite(ev.start_day)) { const t = fromStore(ev.start_day, ev.start_ms); if (compare(t, s.time)) return fmt(t); } }
    return '';
  };
  useEffect(() => {
    const away = (e: PointerEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('pointerdown', away);
    return () => window.removeEventListener('pointerdown', away);
  }, []);
  // Ctrl+F (or Ctrl+K) goes to the search box.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'f' || e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        // (D523, shell-50) On the Timeline page Ctrl+F goes to the timeline's own Find (Ctrl+K still to this box).
        const own = e.key.toLowerCase() === 'f' ? document.querySelector<HTMLInputElement>('[data-testid="timeline-find"]') : null;
        if (own && store.pageNow() === 'timeline') { own.focus(); own.select(); return; }
        box.current?.querySelector('input')?.focus(); setOpen(true);
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  const pick = (item: (typeof results)[number]) => {
    remember();
    // (shell-36, D553) Where you were, for a Back in the note when the result has moved the date, the map or the view.
    const was = { time: s.time, camera: s.camera, spaceId: s.spaceId, layerId: s.layerId, selection: s.selection };
    if (!('cmd' in item) && !('note' in item)) setTimeout(() => {
      if (store.time.day === was.time.day && store.time.ms === was.time.ms && store.spaceId === was.spaceId && store.camera.lon === was.camera.lon && store.camera.lat === was.camera.lat && store.camera.zoom === was.camera.zoom) return;
      store.toast('Brought to what was found.', 'info', { label: 'Back', run: () => {
        if (store.world?.get('map_space', was.spaceId)) store.set({ spaceId: was.spaceId, layerId: was.layerId });
        store.set({ selection: was.selection });
        store.setTime(was.time);
        store.setCamera(was.camera);
      } });
    }, 0);
    if ('today' in item) { s.setCamera({ ...s.camera, lon: item.today.lon, lat: item.today.lat, zoom: Math.max(s.camera.zoom, item.today.zoom) }); }
    else if ('r' in item) goToResult(item.r);
    else if ('cmd' in item) { setOpen(false); setQ(''); (document.activeElement as HTMLElement | null)?.blur(); item.cmd.run(store); return; }
    else if ('note' in item) { setOpen(false); setQ(''); openNote(item.note.id); return; }
    else if ('thing' in item) {
      const g = item.thing.geom;
      let x = 0, y = 0, n = 0;
      for (let i = 0; i + 1 < g.length; i += 2) { x += g[i]; y += g[i + 1]; n++; }
      s.set({ selection: { kind: 'flat', id: item.thing.id }, mode: 'world' });
      if (n) { const [lon, lat] = lonLatOfPlan(x / n, y / n, radiusOf(space)); s.setCamera({ ...s.camera, lon, lat }); }
    } else {
      // A star or planet: chosen, and the view brought to it (D215).
      const st = item.star;
      s.set({ selection: { kind: 'star', id: st.id }, mode: 'world', tool: 'select' });
      s.setCamera(cameraToBody(s.camera, st));
    }
    setOpen(false); setQ(''); (document.activeElement as HTMLElement | null)?.blur();
  };
  // (shell-95) A small magnifier that widens when clicked or with Ctrl+F (and while it holds words). (D530, mapstudio-17)
  const wide = open || !!q;
  return (
    <div className={`search${wide ? ' wide' : ''}`} ref={box}>
      <Icon name="search" size={14} />
      <input value={q} placeholder={wide ? keyWords(settings ? (settings.catalogue === 'solar' ? 'Search, also planets and moons… (Ctrl+F)' : 'Search, also stars… (Ctrl+F)') : 'Search… (Ctrl+F)') : ''} aria-label="Search" title={keyWords('Search the countries, places, events, layers, maps, notes and commands (Ctrl+F or Ctrl+K)')} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} data-testid="search"
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setAt((i) => Math.min(results.length - 1, i + 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((i) => Math.max(0, i - 1)); }
          else if (e.key === 'Enter' && results[at]) { e.preventDefault(); pick(results[at]); }
          // (shell-92) Escape clears the words, and leaves the box.
          else if (e.key === 'Escape') { setQ(''); setOpen(false); (e.target as HTMLInputElement).blur(); }
        }} />
      {/* (shell-92) A small × clears the words. */}
      {q && <button className="search-clear icon-only" aria-label="Clear the search" title="Clear" onPointerDown={(e) => e.preventDefault()} onClick={() => { setQ(''); box.current?.querySelector('input')?.focus(); }} data-testid="search-clear"><Icon name="close" size={12} /></button>}
      {open && !q.trim() && recent.length > 0 && (
        <div className="search-results" data-testid="search-recent">
          <div className="muted pad small-note">Recent searches</div>
          {recent.map((t) => <div key={t} className="search-result" onPointerDown={(e) => { e.preventDefault(); setQ(t); }} data-testid="search-recent-item">{t}</div>)}
        </div>
      )}
      {open && q.trim() && (
        <div className="search-results" data-testid="search-results" ref={list}>
          {results.map((item, i) => {
            const head = i === 0 || groupOf(results[i - 1]) !== groupOf(item) ? groupOf(item) : null;
            const key = 'note' in item ? `note:${item.note.id}` : 'today' in item ? `today:${item.today.what}:${item.today.name}` : 'r' in item ? `${item.r.kind}:${item.r.id}` : 'thing' in item ? `thing:${item.thing.id}` : 'cmd' in item ? `cmd:${item.cmd.id}` : `star:${item.star.id}:${item.title ?? ''}`;
            const title = 'note' in item ? noteGlimpse(item.note, q, 60) : 'today' in item ? item.today.name : 'r' in item ? item.r.title : 'thing' in item ? item.thing.name : 'cmd' in item ? item.cmd.name.replace(/…$/, '') : item.title ?? item.star.name;
            const what = 'note' in item ? writtenAt(item.note.made, Date.now()) : 'today' in item ? item.today.what : 'r' in item ? item.r.what : 'thing' in item ? `On this map (${item.thing.kind})` : 'cmd' in item ? `${item.cmd.id.startsWith('tool-') ? 'Tool' : 'Command'}${item.cmd.shortcut ? ` (${keyWords(item.cmd.shortcut)})` : ''}` : item.what;
            const context = 'note' in item || 'today' in item ? '' : 'r' in item ? [whereTo(item.r), item.r.context].filter(Boolean).join(' · ') : 'thing' in item ? '' : 'cmd' in item ? '' : item.context;
            return (
              <Fragment key={key}>{head && <div className="search-group">{head}</div>}<div className={`search-result ${i === at ? 'on' : ''}`} onPointerDown={(e) => { e.preventDefault(); pick(item); }} onPointerMove={() => i !== at && setAt(i)} data-testid="search-result">
                <div><b>{title}</b> <span className="muted">· {what}</span></div>
                {context && <div className="muted small-note">{context}</div>}
              </div></Fragment>
            );
          })}
          {/* (shell-88) The rest one click away. */}
          {!allShown && all.length > results.length && <button className="link pad search-all" onPointerDown={(e) => e.preventDefault()} onClick={() => setAllShown(true)} data-testid="search-show-all">Show all ({all.length})</button>}
          {/* (shell-114) What Search looks through. */}
          {!results.length && <div className="muted pad">Nothing found among the countries, places, events, layers, maps, notes and commands.</div>}
        </div>
      )}
    </div>
  );
}

/** (D643) x, y pairs of plan metres as longitude, latitude pairs. */
const lonLatGeom = (g: number[], toLonLat: (x: number, y: number) => [number, number]): number[] => { const out: number[] = []; for (let i = 0; i + 1 < g.length; i += 2) { const [lo, la] = toLonLat(g[i], g[i + 1]); out.push(Math.round(lo * 1e8) / 1e8, Math.round(la * 1e8) / 1e8); } return out; };
const fmtKm = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(m >= 10000 ? 0 : 1)} km` : `${Math.round(m)} m`);

/** Export the map at a date as GeoJSON, and the record as CSV, into the project's exports folder. */
export function DataExportDialog() {
  const s = useStore();
  const w = s.world!, e = s.engine!;
  const [t, setT] = useState<Instant>(s.time);
  // (dialogs-17, D552) The ticks of the last export are offered again.
  const [which, setWhichNow] = useState(() => ({ map: true, events: true, entities: true, relations: true, features: true, gltf: false, osm: false, gpkg: false, part: false, real: true, ...lastChoices<Record<string, boolean>>('data-export') }));
  const setWhich = (v: typeof which) => { setWhichNow(v); keepChoices('data-export', v); };
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ dir: string; files: string[] } | null>(null);
  const space = w.get('map_space', s.spaceId), flat = !!flatOf(space);
  // (D643) A flat map placed on a planet map (through any flat maps between): its GIS files at the real place there.
  const placedReal = flat ? realPlace(w, space, e, t) : null;
  const real: RealCoords | null = placedReal && which.real ? { planet: placedReal.planet.name, toLonLat: placedReal.toLonLat, centre: placedReal.centre, turn: placedReal.turn } : null;
  const close = () => s.set({ dialog: null });
  const run = async () => {
    setBusy(true);
    try {
      const files: Array<{ name: string; text: string }> = [];
      const safe = (x: string) => x.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_') || 'map';
      if (which.map) files.push({ name: `${safe(space?.name ?? 'map')}_${isoDate(t).replace(/:/g, '-')}.geojson`, text: JSON.stringify(mapGeoJSON(w, e, s.spaceId, t, real)) });
      if (which.events) files.push({ name: 'events.csv', text: eventsCSV(w) });
      if (which.entities) files.push({ name: 'countries_and_others.csv', text: entitiesCSV(w, e) });
      if (which.relations) files.push({ name: 'relationships.csv', text: relationsCSV(w, e) });
      if (which.features) files.push({ name: 'areas_lines_points.csv', text: featuresCSV(w, e) });
      // (A flat map, D425: as a 3D file and as an OpenStreetMap file, what stands in the date's year.)
      let said = '';
      let gpkg: { name: string; layers: unknown[]; srs?: number } | undefined;
      if (flat && space && (which.gltf || which.osm || which.gpkg)) {
        // (D430) Only the part of the map in view, if asked: a great city is too much for one file.
        const shown = which.part ? shownMapView()?.view : null;
        const part = shown ? viewBox(planXform(shown, radiusOf(space)), shown) : null;
        const year = calendarOfSpace(space).toCivil(t).year, stem = `${safe(space.name)}_${year}${part ? '_part' : ''}`;
        // (D427) A GeoPackage for QGIS: its layers are made here, the file by the service.
        if (which.gpkg) {
          const g = flatLayers(w, s.spaceId, year, part);
          gpkg = real
            ? { name: `${stem}.gpkg`, layers: g.layers.map((l) => ({ ...l, rows: l.rows.map((r) => ({ ...r, geom: lonLatGeom(r.geom, real.toLonLat) })) })), srs: 4326 }
            : { name: `${stem}.gpkg`, layers: g.layers };
          said = `GeoPackage: ${g.layers.length} layer${g.layers.length === 1 ? '' : 's'} (${g.layers.slice(0, 6).map((l) => l.name).join(', ')}${g.layers.length > 6 ? '…' : ''}), ${g.things.toLocaleString('en')} thing${g.things === 1 ? '' : 's'}${g.contours ? `, ${g.contours.toLocaleString('en')} contour lines` : ''}.`;
        }
        if (which.gltf) {
          const g = flatGltf(w, s.spaceId, year, part);
          files.push({ name: `${stem}.gltf`, text: g.text });
          said = `${said ? `${said} ` : ''}3D: ${g.buildings.toLocaleString('en')} building${g.buildings === 1 ? '' : 's'}, ${g.lines.toLocaleString('en')} line${g.lines === 1 ? '' : 's'}, ${g.triangles.toLocaleString('en')} triangles, under ${g.names.length} names.${g.unknown ? ` ${g.unknown.toLocaleString('en')} building${g.unknown === 1 ? ' has' : 's have'} no height: written ${UNKNOWN_HEIGHT} m high (Skyline gives heights).` : ''}`;
        }
        if (which.osm) {
          const g = flatOsm(w, s.spaceId, year, part, real?.toLonLat ?? null);
          files.push({ name: `${stem}.osm`, text: g.text });
          said = `${said ? `${said} ` : ''}OpenStreetMap: ${g.ways.toLocaleString('en')} thing${g.ways === 1 ? '' : 's'}.`;
        }
        if (part) said = `${said} Only the part in view: ${fmtKm(part[2] - part[0])} by ${fmtKm(part[3] - part[1])}.`;
      }
      setNote(said);
      if (!files.length && !gpkg) { s.toast('Choose something to export.', 'refusal'); return; }
      const r = await Api.exportData(s.projectId!, 'data', files, gpkg);
      setDone(r);
    } catch (err) {
      s.toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const box = (k: keyof typeof which, label: string, hint: string) => (
    <label className="check" title={hint}><input type="checkbox" checked={which[k]} onChange={(ev) => setWhich({ ...which, [k]: ev.target.checked })} data-testid={`data-${k}`} /> {label}<span className="muted small-note check-why">{hint}</span></label>
  );
  useEscapeCloses(close);
  return (
    <div className="modal-back" onPointerDown={(ev) => ev.target === ev.currentTarget && close()}>
      <div className="modal" role="dialog" aria-label="Export data" data-testid="data-export-dialog">
        <div className="modal-head"><h2>Export data</h2><button className="close icon-only" onClick={close} aria-label="Close"><Icon name="close" /></button></div>
        {/* (shell-109) The files named, with what they hold. */}
        <p className="muted">Files other programs open: the map as GeoJSON (for QGIS, ArcGIS and other map programs), and the events, countries and relationships as tables (CSV, for spreadsheets). The project itself stays the authoritative copy.</p>
        {box('map', `The map “${space?.name ?? ''}” on the date below (GeoJSON)`, 'Territories by owner, areas, lines, points, cities and characters at that date.')}
        <label className="indent">Date<DateField value={t} onChange={(v) => v && setT(v)} testId="data-date" /></label>
        {box('events', 'Events (CSV)', 'Name, type, start, end, groups, alternatives, description')}
        {box('entities', 'Countries, factions, characters and cities (CSV)', 'With their other names over time and notes')}
        {box('relations', 'Relationships (CSV)', 'One row for each period a relationship holds')}
        {box('features', 'Areas, lines and points over time (CSV)', 'One row for each dated shape or ending; the shapes themselves are in the GeoJSON')}
        {flat && box('gltf', '3D model (glTF)', 'The map in the date\'s year, for Blender, Houdini, Unreal and Unity; in metres.')}
        {flat && box('osm', 'This flat map as an OpenStreetMap file (.osm), as it stands in the date\'s year', 'The map in the date\'s year, for Blender\'s Blosm and Houdini\'s Labs; true to size.')}
        {flat && box('gpkg', 'GeoPackage for QGIS (.gpkg)', 'The map in the date\'s year as QGIS layers, one per kind, heights as columns.')}
        {flat && (which.gltf || which.osm || which.gpkg) && box('part', 'Only the part of the map in view', 'For a big city: zoom in to the part you need, then export.')}
        {placedReal && box('real', `At its real place on ${placedReal.planet.name} (${lonLatText(placedReal.centre[0], placedReal.centre[1], 4)})`, `The map, the GeoPackage and the OpenStreetMap file in longitude and latitude where this map sits on ${placedReal.planet.name}, turned as it is there; untick for plan metres round the map's middle. The 3D model stays in metres.`)}
        {done && <div className="ok-box" data-testid="data-export-result">Wrote {done.files.length} file{done.files.length === 1 ? '' : 's'}.{note && <><br /><span data-testid="data-export-note">{note}</span></>}<br /><span className="path">{done.dir}</span><br /><button onClick={() => Api.showFolder(s.projectId!, 'exports', done.dir)}>Show folder</button></div>}
        {/* (dialogs-52, dialogs-80, D552) How the files write dates, in plain words, above the buttons. */}
        <p className="muted small-note" data-testid="data-export-dates">The files write dates the usual way, year-month-day: {fmt(t)} is written {isoDate(t)}{/^-|^0000/.test(isoDate(t)) ? ' (years before Christ count back from 0, which is 1 BCE)' : ''}.</p>
        <div className="modal-actions"><button onClick={close}>Close</button><button className="primary" disabled={busy} onClick={run} data-testid="data-export-run">{busy ? 'Exporting…' : 'Export'}</button></div>
      </div>
    </div>
  );
}
