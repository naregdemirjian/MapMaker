// "Add today's countries": pick present-day countries (Natural Earth, 1:50m) and add them, with
// their land, to the map in one step: as part of the starting map, or as an event.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { decodeCountries, COUNTRY_GROUP_COLORS, type CountryShape, type CountriesFile } from '../../domain/countries.ts';
import { NEG_INF } from '../../core-time/index.ts';
import { fmt } from '../inputs.tsx';
import { CityFilterControls, loadPlaces } from './Cities.tsx';
import { pickPlaces, type CityFilter } from '../../domain/places.ts';
import { useEscapeCloses } from '../shell/DialogFrame.tsx';
import { keptKind } from '../drafts.ts';
import { useForm, useField, LeftOff } from './Kept.tsx';
import { store } from '../store.ts';
import { CountryMap } from './CountryMap.tsx';
import { Icon } from './Icon.tsx';

let loading: Promise<CountryShape[]> | null = null;
export const loadCountries = () => (loading ??= fetch('data/natural-earth/countries-50m.json').then(async (r) => decodeCountries(await r.json() as CountriesFile)));

const CONTINENTS = ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania', 'Antarctica', 'Seven seas (open ocean)'];

// (D496) Countries ticked and not added: kept for their map; the note after closing opens the window again.
keptKind('add-countries', {
  text: () => "Your choice of today's countries is kept, not added yet",
  back: { label: 'Back to it', run: (target) => { store.openMap(target); store.set({ dialog: 'add-countries', keptNote: null }); } },
  drop: 'Throw it away',
  brief: true,
});

/** (dialogs-17, D552) The last choices made here, kept on this computer and offered next time. */
interface AddChoices { territories: 'own' | 'part' | 'none'; colours: 'map' | 'distinct'; flags: boolean; as: 'start' | 'event' | 'change'; withCities: boolean; cityFilter: CityFilter }
export const lastChoices = <T,>(key: string): Partial<T> => { try { return JSON.parse(localStorage.getItem(`mapmaker.last.${key}`) ?? '{}') as Partial<T>; } catch { return {}; } };
export const keepChoices = (key: string, v: object) => { try { localStorage.setItem(`mapmaker.last.${key}`, JSON.stringify(v)); } catch { /* storage may be unavailable */ } };

export function AddCountriesDialog({ onClose }: { onClose: () => void }) {
  const last = useMemo(() => lastChoices<AddChoices>('add-countries'), []);
  const s = useStore();
  const w = s.world!;
  const [all, setAll] = useState<CountryShape[] | null>(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  // Territories (Greenland, Puerto Rico, Hong Kong…): countries of their own (with their own flags),
  // part of the nation they belong to (their land given to it, when it is added too), or left out.
  // (D496) What is ticked and chosen is kept as it is chosen: ×, Escape and a click beside close the window and lose
  // nothing; only Cancel throws it away.
  const form = useForm('add-countries', s.spaceId);
  const [territories, setTerritories] = useField<'own' | 'part' | 'none'>(form, 'territories', last.territories ?? 'own');
  const [chosenList, setChosenList] = useField<string[]>(form, 'chosen', []);
  const chosen = useMemo(() => new Set(chosenList), [chosenList]);
  const setChosen = (next: Set<string> | ((cur: Set<string>) => Set<string>)) => setChosenList((cur) => [...(typeof next === 'function' ? next(new Set(cur)) : next)]);
  const [colours, setColours] = useField<'map' | 'distinct'>(form, 'colours', last.colours ?? 'map');
  const [flags, setFlags] = useField(form, 'flags', last.flags ?? false);
  const [as, setAs] = useField<'start' | 'event' | 'change'>(form, 'as', last.as ?? 'start');
  const [eventName, setEventName] = useField(form, 'eventName', '');
  // Who gets the land: each chosen country becomes a country of its own, or all of it goes to one
  // of the project's countries (to add Greece's borders to a country of your own, say).
  const [target, setTarget] = useField<'own' | 'into'>(form, 'target', 'own');
  const owners = w.all('entity').filter((e) => e.type_id === 'polity' || e.type_id === 'faction').sort((a, b) => a.name.localeCompare(b.name));
  const [intoId, setIntoId] = useField<string>(form, 'intoId', () => {
    const sel = s.selection;
    return sel?.kind === 'entity' && owners.some((e) => e.id === sel.id) ? sel.id : owners[0]?.id ?? '';
  }, (id) => owners.some((e) => e.id === id));
  const into = target === 'into' ? owners.find((e) => e.id === intoId) ?? null : null;
  // Their cities too (D173), chosen as a map would show them.
  const [withCities, setWithCities] = useField(form, 'withCities', last.withCities ?? false);
  const [cityFilter, setCityFilter] = useField<CityFilter>(form, 'cityFilter', last.cityFilter ?? { minSharePct: 5, capitals: 'national', economic: 2, minPopulation: 0, only: null });
  const close = () => s.closeKept('add-countries', s.spaceId, form.changed);
  const cancel = () => { form.done(); onClose(); };
  useEffect(() => { loadCountries().then(setAll, (e: Error) => setError(e.message)); }, []);
  // (As part of their nation, territories are not listed: they come with it. Antarctica belongs to nobody.)
  const pool = useMemo(() => (all ?? []).filter((c) => c.nation || territories === 'own' || (territories === 'part' && c.name === 'Antarctica')), [all, territories]);
  const listed = useMemo(() => new Set(pool.map((c) => c.name)), [pool]);
  const listBox = useRef<HTMLDivElement>(null);
  const shown = pool.filter((c) => !q.trim() || c.name.toLowerCase().includes(q.trim().toLowerCase()));
  const existing = new Set(w.all('entity').map((e) => e.name.toLowerCase()));
  const toggle = (names: string[], on: boolean) => setChosen((cur) => { const n = new Set(cur); for (const x of names) { if (on) n.add(x); else n.delete(x); } return n; });

  const add = () => {
    let list = (all ?? []).filter((c) => chosen.has(c.name));
    if (!list.length) return;
    // Territories as part of their nation: their land goes with the nation's (when it is chosen).
    const parts = new Map<string, CountryShape[]>();
    if (territories === 'part') for (const t of (all ?? []).filter((c) => !c.nation && c.of && c.name !== 'Antarctica')) {
      const nation = list.find((n) => n.name === t.of);
      if (nation) parts.set(nation.name, [...(parts.get(nation.name) ?? []), t]);
    }
    if (territories === 'part') list = list.filter((c) => c.nation || c.name === 'Antarctica');
    if (target === 'into' && !into) { s.toast('Choose the country that gets the land.', 'refusal'); return; }
    const countries: cmd.CountryToAdd[] = list.map((c, i) => ({
      name: c.name, polygons: [...c.polygons, ...(parts.get(c.name) ?? []).flatMap((t) => t.polygons)],
      color: colours === 'map' ? COUNTRY_GROUP_COLORS[(c.colorGroup - 1 + COUNTRY_GROUP_COLORS.length) % COUNTRY_GROUP_COLORS.length] : `hsl(${Math.round((i * 137.508) % 360)}, 45%, 52%)`,
      fill: flags && c.flag ? { kind: 'image', asset: `data/flags/${c.flag}.svg`, fit: 'fill' } : undefined,
    }));
    const layerId = s.layerId;
    if (!layerId) { s.toast('This map has no layer for countries.', 'refusal'); return; }
    keepChoices('add-countries', { territories, colours, flags, as, withCities, cityFilter });
    s.set({ busy: `Adding ${list.length} ${list.length === 1 ? 'country' : 'countries'}…` });
    // (feedback-42, D552) With their cities ticked, the cities are added in the same step as the countries: one Undo
    // takes back both, and the note says how many of each (or that the cities could not be added).
    const places = withCities && !into ? loadPlaces().catch(() => null) : Promise.resolve(null);
    void places.then((pl) => setTimeout(() => {
      const label = withCities && !into ? `Add ${list.length} ${list.length === 1 ? 'country' : 'countries'} and their cities` : undefined;
      s.beginGesture();
      const r = s.execute((wd, en) => cmd.addCountries(wd, en, {
        spaceId: s.spaceId, layerId, countries,
        mode: as === 'change' ? { kind: 'change', t: s.time } : { kind: 'correct', t: NEG_INF },
        newEvent: as === 'event' ? { name: eventName.trim() || (into ? `${list.length === 1 ? list[0].name : 'Land'} joins ${into.name}` : 'Present-day borders'), start: s.time } : undefined,
        into: into?.id,
      }));
      let cities = '';
      if (r && withCities && !into) {
        if (!pl) cities = ' Their cities could not be added: the list of cities could not be read.';
        else {
          const picked = pickPlaces(pl, new Set(list.map((c) => c.name)), cityFilter);
          const c = picked.length ? s.execute((wd) => cmd.addCities(wd, { spaceId: s.spaceId, places: picked, mode: r.eventId ? { kind: 'new', eventId: r.eventId } : as === 'change' ? { kind: 'change', t: s.time } : { kind: 'correct', t: NEG_INF } })) : null;
          cities = picked.length && c === undefined ? ' Their cities could not be added.' : '';
          if (c) cities = ` and ${c.length.toLocaleString()} ${c.length === 1 ? 'city' : 'cities'}`;
        }
      }
      s.endGesture(false, label);
      s.set({ busy: null });
      if (r) {
        s.result(into ? `Added the land of ${list.length === 1 ? list[0].name : `${list.length} countries`} to ${into.name}.` : cities.startsWith(' and') ? `Added ${list.length.toLocaleString()} ${list.length === 1 ? 'country' : 'countries'}${cities}.` : `Added ${list.length} ${list.length === 1 ? 'country' : 'countries'}.${cities}`);
        if (r.eventId) s.set({ selection: { kind: 'event', id: r.eventId } });
        form.done();
        onClose();
      }
    }, 30));
  };

  useEscapeCloses(close);
  return (
    <div className="modal-back" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal wide add-countries" role="dialog" aria-label="Add today's countries" data-testid="add-countries">
        <div className="modal-head"><h2>Add today's countries</h2><button className="close icon-only" onClick={close} aria-label="Close"><Icon name="close" /></button></div>
        <LeftOff draft={form} />
        <p className="muted">Present-day countries and their borders (from Natural Earth, at a scale fit for whole continents). Choose some or all; you can change them like any other country afterwards.</p>
        {error && <p className="error">{error}</p>}
        {!all && !error && <p className="muted">Loading…</p>}
        {all && <>
          <div className="country-filters">
            <input placeholder="Search, e.g. Peru" value={q} onChange={(e) => setQ(e.target.value)} data-testid="country-search" />
            <label className="inline" title="Greenland, Puerto Rico, Hong Kong, New Caledonia and the like">Territories
              <select value={territories} onChange={(e) => setTerritories(e.target.value as typeof territories)} data-testid="countries-territories">
                <option value="own">On their own</option>
                <option value="part">With their nation</option>
                <option value="none">Left out</option>
              </select>
            </label>
          </div>
          <div className="continents">
            {CONTINENTS.map((ct) => {
              const names = pool.filter((c) => c.continent === ct).map((c) => c.name);
              if (!names.length) return null;
              const allOn = names.every((n) => chosen.has(n));
              return <button key={ct} className={`small ${allOn ? 'on' : ''}`} onClick={() => toggle(names, !allOn)} data-testid={`continent-${ct}`}>{ct === 'Seven seas (open ocean)' ? 'Open ocean' : ct} ({names.length})</button>;
            })}
            <button className="small" onClick={() => toggle(shown.map((c) => c.name), true)} data-testid="choose-all-shown">Tick all listed</button>
            <button className="small" onClick={() => setChosen(new Set())}>None</button>
          </div>
          {/* (D571, dialogs-28) The list, and beside it a small world map where a click ticks a country. */}
          <div className="country-pick">
          <div className="country-list" ref={listBox}>
            {shown.map((c) => (
              <label key={c.name} className="check country-row">
                <input type="checkbox" checked={chosen.has(c.name)} onChange={(e) => toggle([c.name], e.target.checked)} data-testid={`country-${c.name}`} />
                {c.flag ? <img src={`data/flags/${c.flag}.svg`} alt="" loading="lazy" /> : <span className="noflag" />}
                <span>{c.name}</span>
                <span className="muted">{c.continent}{target === 'own' && existing.has(c.name.toLowerCase()) ? ' · in project' : ''}</span>
              </label>
            ))}
          </div>
          <CountryMap shapes={all} listed={listed} chosen={chosen} onPick={(name) => {
            const on = !chosen.has(name);
            toggle([name], on);
            // (The row brought into view, if the search shows it.)
            listBox.current?.querySelector(`[data-testid="country-${CSS.escape(name)}"]`)?.closest('label')?.scrollIntoView({ block: 'nearest' });
          }} />
          </div>
          <h4>Who gets the land</h4>
          <label className="check"><input type="radio" name="target" checked={target === 'own'} onChange={() => setTarget('own')} /> Separate countries</label>
          <label className="check"><input type="radio" name="target" checked={target === 'into'} onChange={() => setTarget('into')} disabled={!owners.length} data-testid="countries-into" /> Add the land to one of your countries{!owners.length ? ' (there are none yet)' : ''}</label>
          {target === 'into' && <label>Country<select value={intoId} onChange={(e) => setIntoId(e.target.value)} data-testid="countries-into-target">
            {owners.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select></label>}
          {/* (dialogs-90, dialogs-143, D552) How they look and their cities, each under its own heading, folded under More. */}
          {target === 'own' && <details className="more-fold" data-testid="add-countries-more" open={flags || withCities || colours !== 'map'}>
            <summary>More: how they look, their cities</summary>
            <h4>How they look</h4>
            <label>Colours<select value={colours} onChange={(e) => setColours(e.target.value as 'map' | 'distinct')}>
              <option value="map">Map colours (neighbours always differ)</option><option value="distinct">A different colour for each</option>
            </select></label>
            <label className="check"><input type="checkbox" checked={flags} onChange={(e) => setFlags(e.target.checked)} data-testid="countries-flags" /> Fill each with its flag</label>
            <h4>Their cities</h4>
            <label className="check"><input type="checkbox" checked={withCities} onChange={(e) => setWithCities(e.target.checked)} data-testid="countries-with-cities" /> Add their cities too</label>
            {withCities && <CityFilterControls value={cityFilter} onChange={setCityFilter} testId="countries-cities-filter" />}
          </details>}
          <h4>When</h4>
          <label className="check"><input type="radio" name="when" checked={as === 'start'} onChange={() => setAs('start')} data-testid="countries-as-start" /> From the beginning</label>
          <label className="check"><input type="radio" name="when" checked={as === 'change'} onChange={() => setAs('change')} data-testid="countries-as-change" /> From {fmt(s.time)} on, without an event</label>
          <label className="check"><input type="radio" name="when" checked={as === 'event'} onChange={() => setAs('event')} data-testid="countries-as-event" /> A change on {fmt(s.time)}, as a new event</label>
          {as === 'event' && <label>Event name<input value={eventName} onChange={(e) => setEventName(e.target.value)} placeholder={into ? `${chosen.size === 1 ? [...chosen][0] : 'Land'} joins ${into.name}` : 'Present-day borders'} /></label>}
        </>}
        <div className="modal-actions">
          <button onClick={cancel} data-testid="add-countries-cancel">Cancel</button>
          <button className="primary" disabled={!chosen.size} onClick={add} data-testid="add-countries-go">{!chosen.size ? 'Choose countries to add' : into ? `Add to ${into.name}` : `Add ${chosen.size} ${chosen.size === 1 ? 'country' : 'countries'}`}</button>
        </div>
      </div>
    </div>
  );
}
