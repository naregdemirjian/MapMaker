// Today's cities and capitals (D173): adding them (on their own, or with today's countries) and choosing which a
// map shows: by their share of their country's people, their size, capitals, economic centres, or a list.
import { Help } from './Help.tsx';
import { lastChoices, keepChoices } from './AddCountries.tsx';
import { useEffect, useMemo, useState } from 'react';
import { useStore, store } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { decodePlaces, pickPlaces, placeMetaOf, cityFilterOf, ECONOMIC_LEVELS, type CityFilter, type TodayPlace, type PlacesFile } from '../../domain/places.ts';
import { cityFilterOfSpace, basemapSourceOf } from '../../world-model/world-settings.ts';
import { NEG_INF } from '../../core-time/index.ts';
import { fmt } from '../inputs.tsx';
import { useEscapeCloses } from '../shell/DialogFrame.tsx';
import { keptKind } from '../drafts.ts';
import { useForm, useField, LeftOff } from './Kept.tsx';
import { Icon } from './Icon.tsx';

let loading: Promise<TodayPlace[]> | null = null;
export const loadPlaces = () => (loading ??= fetch('data/natural-earth/places-10m.json').then(async (r) => decodePlaces(await r.json() as PlacesFile)));

const POPULATIONS = [0, 100_000, 250_000, 500_000, 1_000_000, 2_000_000, 5_000_000, 10_000_000];
const popName = (n: number) => (n === 0 ? 'any size' : n >= 1e6 ? `${n / 1e6} million or more` : `${(n / 1000).toLocaleString()},000 or more`);

/** The filter's controls: share of the country's people, size, capitals and economic centres kept regardless. */
export function CityFilterControls({ value, onChange, testId = 'city-filter' }: { value: CityFilter; onChange: (f: CityFilter) => void; testId?: string }) {
  // (Taking effect as it is dragged; the whole drag saved as one step when it is let go, D483.)
  const [share, setShare] = useState<number | null>(null);
  const v = share ?? value.minSharePct;
  const change = (n: number) => { setShare(n); if (n !== value.minSharePct) onChange({ ...value, minSharePct: n }); };
  const done = () => setShare(null);
  return (
    <div className="city-filter" data-testid={testId}>
      {/* (dialogs-85) The rule as one sentence on one line, the slider under it. */}
      <div className="city-rule">Cities with at least <b data-testid={`${testId}-share-text`}>{v > 0 ? `${v.toFixed(v < 1 ? 1 : 0)} %` : 'any share'}</b> of their country's people, of <select aria-label="Size" value={value.minPopulation} onChange={(e) => onChange({ ...value, minPopulation: Number(e.target.value) })} data-testid={`${testId}-population`}>
        {POPULATIONS.map((n) => <option key={n} value={n}>{popName(n)}</option>)}
      </select></div>
      <input type="range" aria-label="Share of their country's people" min={0} max={40} step={0.5} value={v} onChange={(e) => change(Number(e.target.value))} onPointerUp={done} onKeyUp={done} onBlur={done} data-testid={`${testId}-share`} />
      <label>Always keep capitals<select value={value.capitals} onChange={(e) => onChange({ ...value, capitals: e.target.value as CityFilter['capitals'] })} data-testid={`${testId}-capitals`}>
        <option value="none">No</option>
        <option value="national">National capitals</option>
        <option value="all">National and regional capitals</option>
      </select></label>
      <label>Always keep economic centres<select value={value.economic} onChange={(e) => onChange({ ...value, economic: Number(e.target.value) as CityFilter['economic'] })} data-testid={`${testId}-economic`}>
        {ECONOMIC_LEVELS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
      </select></label>
      <p className="muted small-note">Populations are of the urban area, from a public atlas of today's cities.</p>
      <p className="muted small-note" title="Natural Earth; world cities are those it marks from the Globalization and World Cities ranking">Source: Natural Earth (hover for more).</p>
    </div>
  );
}

// (D496) Cities chosen and not added: kept for their map; the note after closing opens the window again.
keptKind('add-cities', {
  text: () => "Your choice of today's cities is kept, not added yet",
  back: { label: 'Back to it', run: (target) => { store.openMap(target); store.set({ dialog: 'add-cities', keptNote: null }); } },
  drop: 'Throw it away',
  brief: true,
});

/** "Add today's cities": choose countries and which of their cities, then when they are on the map. */
export function AddCitiesDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const [all, setAll] = useState<TodayPlace[] | null>(null);
  const [error, setError] = useState('');
  // (D496) What is chosen is kept as it is chosen: ×, Escape and a click beside close the window and lose nothing;
  // only Cancel throws it away.
  const form = useForm('add-cities', s.spaceId);
  // (dialogs-17, D552) The last choices made here are offered again; (D531) opened from What is shown, with its rules.
  const last = useMemo(() => lastChoices<{ filter: CityFilter; scope: 'all' | 'map' | 'chosen'; as: 'start' | 'change' | 'event' }>('add-cities'), []);
  const [filter, setFilter] = useField<CityFilter>(form, 'filter', () => s.citiesStart ?? last.filter ?? { minSharePct: 5, capitals: 'national', economic: 2, minPopulation: 0, only: null });
  useEffect(() => { if (s.citiesStart) s.set({ citiesStart: null }); }, []);
  const [scope, setScope] = useField<'all' | 'map' | 'chosen'>(form, 'scope', last.scope ?? 'map');
  const [q, setQ] = useState('');
  const [chosenList, setChosenList] = useField<string[]>(form, 'chosen', []);
  const chosen = useMemo(() => new Set(chosenList), [chosenList]);
  const setChosen = (next: (cur: Set<string>) => Set<string>) => setChosenList((cur) => [...next(new Set(cur))]);
  const [as, setAs] = useField<'start' | 'change' | 'event'>(form, 'as', last.as ?? 'start');
  const [eventName, setEventName] = useState('');
  const close = () => s.closeKept('add-cities', s.spaceId, form.changed);
  const cancel = () => { form.done(); onClose(); };
  useEffect(() => { loadPlaces().then(setAll, (e: Error) => setError(e.message)); }, []);
  // (dialogs-61) Opened from What is shown's offer: its rules filled in, for the countries on the map.
  useEffect(() => { const r = s.citiesRules; if (r) { setFilter({ ...r, only: null }); setScope('map'); s.set({ citiesRules: null }); } }, []);
  const w = s.world!;
  const countries = useMemo(() => [...new Set((all ?? []).map((p) => p.country))].sort(), [all]);
  const onMap = useMemo(() => new Set(w.all('entity').filter((e) => e.type_id === 'polity').map((e) => e.name)), [w]);
  const set = scope === 'all' ? null : scope === 'map' ? onMap : chosen;
  const picked = useMemo(() => (all ? pickPlaces(all, set, filter) : []), [all, set, filter]);
  const add = () => {
    if (!picked.length) return;
    s.set({ busy: `Adding ${picked.length} cities…` });
    keepChoices('add-cities', { filter, scope, as });
    setTimeout(() => {
      // (dialogs-144, D552) As a new event too, as the countries can be: the event and its cities one step.
      s.beginGesture();
      const ev = as === 'event' ? s.execute((wd) => cmd.createEvent(wd, { name: eventName.trim() || 'Present-day cities', start: s.time })) : null;
      const r = as === 'event' && !ev ? undefined : s.execute((wd) => cmd.addCities(wd, { spaceId: s.spaceId, places: picked, mode: ev ? { kind: 'new', eventId: ev } : as === 'change' ? { kind: 'change', t: s.time } : { kind: 'correct', t: NEG_INF } }));
      s.endGesture(false, as === 'event' ? `Add ${picked.length} cities as a new event` : undefined);
      s.set({ busy: null });
      if (r) { s.result(`Added ${r.length} ${r.length === 1 ? 'city' : 'cities'}.`); if (ev) s.set({ selection: { kind: 'event', id: ev } }); form.done(); onClose(); }
    }, 30);
  };
  useEscapeCloses(close);
  return (
    <div className="modal-back" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal wide" role="dialog" aria-label="Add today's cities" data-testid="add-cities">
        <div className="modal-head"><h2>Add today's cities</h2><button className="close icon-only" onClick={close} aria-label="Close"><Icon name="close" /></button></div>
        <LeftOff draft={form} />
        <p className="muted"><Help said label="About these cities" text={'7,289 present-day cities (Natural Earth), editable like yours; narrow later in What the map shows.'} /></p>
        {error && <p className="error">{error}</p>}
        {!all && !error && <p className="muted">Loading…</p>}
        {all && <>
          <h4>Of which countries</h4>
          <label className="check"><input type="radio" checked={scope === 'map'} onChange={() => setScope('map')} data-testid="cities-scope-map" /> The countries on this map with today's names ({countries.filter((c) => onMap.has(c)).length})</label>
          <label className="check"><input type="radio" checked={scope === 'all'} onChange={() => setScope('all')} data-testid="cities-scope-all" /> Every country</label>
          <label className="check"><input type="radio" checked={scope === 'chosen'} onChange={() => setScope('chosen')} data-testid="cities-scope-chosen" /> The countries I choose{scope === 'chosen' && chosen.size ? ` (${chosen.size})` : ''}</label>
          {scope === 'chosen' && <>
            <input placeholder="Search, e.g. Armenia" value={q} onChange={(e) => setQ(e.target.value)} data-testid="cities-country-search" />
            <div className="country-list short">
              {countries.filter((c) => !q.trim() || c.toLowerCase().includes(q.trim().toLowerCase())).map((c) => (
                <label key={c} className="check country-row"><input type="checkbox" checked={chosen.has(c)} onChange={(e) => setChosen((cur) => { const n = new Set(cur); if (e.target.checked) n.add(c); else n.delete(c); return n; })} data-testid={`cities-country-${c}`} /> {c}</label>
              ))}
            </div>
          </>}
          <h4>Which cities to add</h4>
          <CityFilterControls value={filter} onChange={setFilter} testId="add-cities-filter" />
          <p data-testid="cities-count"><b>{picked.length.toLocaleString()}</b> cities{picked.length ? `: ${picked.slice(0, 8).map((p) => p.name).join(', ')}${picked.length > 8 ? '…' : ''}` : ''}</p>
          <h4>When</h4>
          <label className="check"><input type="radio" checked={as === 'start'} onChange={() => setAs('start')} /> From the beginning</label>
          <label className="check"><input type="radio" checked={as === 'change'} onChange={() => setAs('change')} data-testid="cities-as-change" /> From {fmt(s.time)} on, without an event</label>
          <label className="check"><input type="radio" checked={as === 'event'} onChange={() => setAs('event')} data-testid="cities-as-event" /> A change on {fmt(s.time)}, as a new event</label>
          {as === 'event' && <label>Event name<input value={eventName} onChange={(e) => setEventName(e.target.value)} placeholder="Present-day cities" data-testid="cities-event-name" /></label>}
        </>}
        <div className="modal-actions">
          <button onClick={cancel} data-testid="add-cities-cancel">Cancel</button>
          <button className="primary" disabled={!picked.length} onClick={add} data-testid="add-cities-go">{picked.length ? `Add ${picked.length.toLocaleString()} ${picked.length === 1 ? 'city' : 'cities'}` : 'No cities chosen yet'}</button>
        </div>
      </div>
    </div>
  );
}

/** The "Cities shown" part of "What is shown" (D173): the map's filter, or a list of the cities it shows. */
export function CitiesShownSection({ spaceId }: { spaceId: string }) {
  const s = useStore();
  const w = s.world!;
  const space = w.get('map_space', spaceId);
  const f = cityFilterOfSpace(space);
  const [q, setQ] = useState('');
  const save = (next: CityFilter) => s.execute((wd) => cmd.setWorldShow(wd, spaceId, { cities: cityFilterOf(next) }));
  const cities = w.all('entity').filter((e) => e.type_id === 'settlement').sort((a, b) => (placeMetaOf(b.style)?.population ?? 0) - (placeMetaOf(a.style)?.population ?? 0) || a.name.localeCompare(b.name));
  const fromToday = cities.filter((e) => placeMetaOf(e.style)).length;
  // Today's cities these rules show that are not on the map yet (D188): the rules choose among the cities added, so
  // those are offered here, to add in one step (of the countries on the map with today's names).
  const earth = !!space && space.kind === 'sphere' && basemapSourceOf(space) === 'natural-earth';
  const [all, setAll] = useState<TodayPlace[] | null>(null);
  useEffect(() => { if (earth) loadPlaces().then(setAll, () => setAll([])); }, [earth]);
  const onMap = useMemo(() => new Set(w.all('entity').filter((e) => e.type_id === 'polity').map((e) => e.name)), [w, s.journal.head]);
  const missing = useMemo(() => (all && !f.only && onMap.size ? cmd.todaysCitiesMissing(w, spaceId, pickPlaces(all, onMap, f)) : []), [all, f, onMap, w, spaceId, s.journal.head]);
  // (dialogs-61, dialogs-134) The offer opens Add today's cities with these rules filled in (adding is that window's);
  // closing it comes back here when this was a window.
  const openAdd = (rules: CityFilter | null) => s.set({ dialog: 'add-cities', dialogBack: s.dialog === 'show' ? 'show' : null, citiesRules: rules });
  return (
    <section className="cities-shown" data-testid="cities-shown">
      <h3>Which cities to show</h3>
      <label className="check"><input type="radio" checked={!f.only} onChange={() => save({ ...f, only: null })} data-testid="cities-shown-filter" /> As the rules below say{fromToday < cities.length && <Help text="Cities you made yourself always show." />}</label>
      <label className="check"><input type="radio" checked={!!f.only} onChange={() => save({ ...f, only: f.only ?? [] })} data-testid="cities-shown-only" /> Only the cities I choose</label>
      {!f.only && <CityFilterControls value={f} onChange={save} testId="show-cities-filter" />}
      {earth && !cities.length && <p className="muted" data-testid="cities-shown-none">There are no cities on this map yet: the rules choose among the cities added. <button className="link" onClick={() => openAdd(null)} data-testid="cities-shown-open-add">Add today's cities…</button></p>}
      {missing.length > 0 && cities.length > 0 && (
        <p className="cities-missing" data-testid="cities-shown-missing" title={`${missing.slice(0, 8).map((p) => p.name).join(', ')}${missing.length > 8 ? '…' : ''}`}>{missing.length.toLocaleString()} more of today's cities pass these rules.{' '}
          <button className="link" onClick={() => openAdd(f)} data-testid="cities-shown-add-missing">Add them…</button></p>
      )}
      {f.only && <>
        <input placeholder="Search cities" value={q} onChange={(e) => setQ(e.target.value)} data-testid="cities-shown-search" />
        <div className="country-list short">
          {cities.filter((e) => !q.trim() || e.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 400).map((e) => {
            const m = placeMetaOf(e.style);
            return (
              <label key={e.id} className="check country-row"><input type="checkbox" checked={f.only!.includes(e.id)} onChange={(ev) => save({ ...f, only: ev.target.checked ? [...f.only!, e.id] : f.only!.filter((x) => x !== e.id) })} data-testid={`cities-shown-${e.name}`} />
                <span>{e.name}</span><span className="muted">{m ? `${m.country}${m.capital === 'national' ? ', capital' : ''} · ${m.population.toLocaleString()}` : ''}</span></label>
            );
          })}
        </div>
        <p className="muted">{f.only.length} of {cities.length} cities shown.</p>
      </>}
    </section>
  );
}
