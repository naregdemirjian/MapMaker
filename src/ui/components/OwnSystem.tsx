// A solar system of the user's own (D451): the buttons on its map (Add star, Add planet, Add moon), the window that
// adds or changes one (its orbit: the usual, or the user's own), what a body's panel says and offers, the list of
// what the system holds in the map's Properties, and the right-click menu on the map.
import { useMemo, useState } from 'react';
import { useStore, store, type MenuItem } from '../store.ts';
import { Modal, newSeed } from './Dialogs.tsx';
import { PropGroup } from '../shell/Group.tsx';
import { Help } from './Help.tsx';
import { fmt } from '../inputs.tsx';
import { addOwnBody, changeOwnBody, removeOwnBody, createBodyMap, ownSystemOn, bodyFrom, bodyProblem, mapProblem, lightOf, centreName, bodyNews, takeFromSystem, type BodyLight, type NewBody, type OwnBodyAsk } from '../../domain/own-system.ts';
import { linkOf, mapsOfThing } from '../../domain/links.ts';
import { simOf } from '../../world-model/world-settings.ts';
import { simFoundation } from '../planet-engine.ts';
import {
  EARTH_ORBIT, MOON_ORBIT, MIDDLE, EARTH_RADIUS, STAR_CLASSES, starClassOf, orbitOf, periodDays, placesAt, timeWords,
  type OwnBody, type OwnKind, type OwnOrbit, type OwnSystem,
} from '../../space/own-system.ts';
import { AU_KM } from '../../space/solar.ts';
import { bringSpaceViewTo } from './SpaceView.tsx';
import { GlobeLookButton } from './GlobeLookButton.tsx';
import { Icon } from './Icon.tsx';
import { asRow } from '../rows.ts';


const KIND_WORD: Record<OwnKind, string> = { star: 'star', planet: 'planet', moon: 'moon' };
const num = (v: string) => (v.trim() === '' ? NaN : Number(v.replace(',', '.')));
const show = (v: number, digits = 6) => String(Number(v.toPrecision(digits)));
/** Light as a multiple of what the Earth gets, in few digits. */
const share = (v: number) => (v >= 100 ? Math.round(v).toLocaleString('en-GB') : v >= 10 ? v.toFixed(0) : v >= 0.1 ? v.toFixed(2) : v.toPrecision(2));
const sameOrbit = (a: OwnOrbit, b: OwnOrbit) => a.au === b.au && a.e === b.e && a.tilt === b.tilt && a.node === b.node && a.peri === b.peri && a.start === b.start && a.days === b.days;

/** The orbit a new body of a kind has unless another is given: the Earth's, the Moon's, the middle of the system. */
export const usualOrbit = (kind: OwnKind): OwnOrbit => (kind === 'moon' ? MOON_ORBIT : kind === 'star' ? MIDDLE : EARTH_ORBIT);
const USUAL_NAME: Record<OwnKind, string> = { planet: 'The Earth’s orbit (the usual)', moon: 'The Moon’s orbit (the usual)', star: 'In the middle of the system' };

/** An orbit as the form holds it: one of the choices offered, or the user's own numbers. */
export interface OrbitForm { choice: string; dist: string; e: string; tilt: string; start: string; byHand: boolean; days: string; base: OwnOrbit }
/** A further choice beside the usual and the user's own (a map's own orbit, when a map is linked as a new planet). */
export interface OrbitExtra { id: string; name: string; orbit: OwnOrbit }

/** The form of an orbit: the choice it matches, its numbers ready to change (a moon's distance in km). */
export function orbitForm(kind: OwnKind, orbit: OwnOrbit, extra?: OrbitExtra): OrbitForm {
  const usual = usualOrbit(kind);
  // (A further star does not stand in the middle: its usual is not offered as the start.)
  const choice = extra && sameOrbit(orbit, extra.orbit) ? extra.id : sameOrbit(orbit, usual) ? 'usual' : 'own';
  return { choice, dist: kind === 'moon' ? show(orbit.au * AU_KM, 7) : show(orbit.au), e: show(orbit.e, 4), tilt: show(orbit.tilt, 4), start: show(orbit.start, 5), byHand: orbit.days !== undefined, days: orbit.days !== undefined ? show(orbit.days) : '', base: orbit };
}

/** The orbit a form gives (not yet checked: what is not a number stays so, and is refused when used). */
export function orbitFromForm(kind: OwnKind, f: OrbitForm, extra?: OrbitExtra): OwnOrbit {
  if (f.choice === 'usual') return { ...usualOrbit(kind) };
  if (extra && f.choice === extra.id) return { ...extra.orbit };
  const { days: _d, ...base } = f.base;
  return { ...base, au: kind === 'moon' ? num(f.dist) / AU_KM : num(f.dist), e: num(f.e), tilt: num(f.tilt), start: num(f.start), ...(f.byHand ? { days: num(f.days) } : {}) };
}

/** The orbit's choice and, for the user's own, its numbers; and how long once round takes with them. */
export function OrbitFields({ kind, form, set, sys, body, extra }: { kind: OwnKind; form: OrbitForm; set: (f: OrbitForm) => void; sys: OwnSystem; body: OwnBody; extra?: OrbitExtra }) {
  const own = form.choice === 'own', moon = kind === 'moon';
  const orbit = orbitFromForm(kind, form, extra), whole = [orbit.au, orbit.e, orbit.tilt, orbit.start].every(Number.isFinite);
  const days = whole ? periodDays(sys, { ...body, orbit: orbitOf({ ...orbit, days: undefined }) }) : NaN;
  const from = centreName(sys, body);
  // (The light it gets there, and where seas could stay liquid: what its own map would be made with.)
  const light = whole && kind !== 'star' ? lightOf(sys, { ...body, orbit: orbitOf(orbit) }) : null;
  // (Taking the numbers in hand starts from the orbit chosen until then.)
  // (space-37, D541) The distance, the number most changed, is at hand at once: typing one takes the orbit as one's own.
  const distNow = moon ? Math.round(orbit.au * AU_KM) : Number(orbit.au.toPrecision(4));
  const setDist = (v: string) => set({ ...orbitForm(kind, orbitOf(orbitFromForm(kind, form, extra))), choice: 'own', dist: v });
  const choose = (choice: string) => set(choice === 'own' ? { ...orbitForm(kind, orbitOf(orbitFromForm(kind, form, extra))), choice: 'own' } : { ...form, choice });
  return (
    <>
      <label>Its orbit
        <select value={form.choice} onChange={(e) => choose(e.target.value)} data-testid="own-orbit-choice">
          <option value="usual">{USUAL_NAME[kind]}</option>
          {extra && <option value={extra.id}>{extra.name}</option>}
          <option value="own">{kind === 'star' ? 'Going round the middle…' : 'An orbit of my own…'}</option>
        </select>
      </label>
      {kind !== 'star' && <label title={moon ? 'The Moon: 384,400 km' : 'The Earth: 1 au (150 million km); Mars 1.5; Jupiter 5.2; Neptune 30'}>{moon ? 'Distance from its planet, km' : 'Distance from its star, au'}
        <input type="number" min="0" step="any" value={own ? form.dist : Number.isFinite(distNow) ? String(distNow) : ''} onChange={(e) => (own ? set({ ...form, dist: e.target.value }) : setDist(e.target.value))} data-testid="own-orbit-distance" />
      </label>}
      {own && <div className="own-orbit" data-testid="own-orbit-fields">
        {kind === 'star' && <label title="From the middle of the system, in au">Distance, au
          <input type="number" min="0" step="any" value={form.dist} onChange={(e) => set({ ...form, dist: e.target.value })} data-testid="own-orbit-distance" />
        </label>}
        <label title="0: a circle. The Earth: 0.017; Mars 0.09; Pluto 0.25; a comet 0.9">How stretched (0 to 0.95)
          <input type="number" min="0" max="0.95" step="0.01" value={form.e} onChange={(e) => set({ ...form, e: e.target.value })} data-testid="own-orbit-e" />
        </label>
        <label title="Against the plane of the system. Over 90°: going round the other way">Tilt of the orbit, °
          <input type="number" min="0" max="180" step="any" value={form.tilt} onChange={(e) => set({ ...form, tilt: e.target.value })} data-testid="own-orbit-tilt" />
        </label>
        <label title="Its place on the orbit on 1 January 2000, in degrees.">Where it starts, °
          <input type="number" min="0" max="360" step="any" value={form.start} onChange={(e) => set({ ...form, start: e.target.value })} data-testid="own-orbit-start" />
        </label>
        <label className="check own-orbit-wide" title="Unticked, it follows from the orbit and what it goes round.">
          <input type="checkbox" checked={form.byHand} onChange={(e) => set({ ...form, byHand: e.target.checked, days: e.target.checked && !form.days && Number.isFinite(days) ? show(days, 5) : form.days })} data-testid="own-orbit-byhand" /> Set how long once round takes myself
        </label>
        {form.byHand && <label className="own-orbit-wide">Once round, days
          <input type="number" min="0.01" step="any" value={form.days} onChange={(e) => set({ ...form, days: e.target.value })} data-testid="own-orbit-days" />
        </label>}
      </div>}
      <p className="muted small-note own-year" data-testid="own-orbit-year">
        {!whole ? 'Give the orbit its numbers.'
          : !(orbit.au > 0) ? ''
          : `${moon ? `${Math.round(orbit.au * AU_KM).toLocaleString('en-GB')} km` : `${show(orbit.au, 4)} au (1 au: the Earth's distance from the Sun)`} from ${from}; once round in ${own && form.byHand && Number.isFinite(num(form.days)) ? `${timeWords(num(form.days))} (set by you)` : timeWords(days)}.`}
        {light && <span data-testid="own-orbit-light"> {moon ? 'With its planet it' : 'It'} gets {share(light.earths)} times the light the Earth gets{moon ? '.' : `; round this star, seas can stay liquid from about ${show(light.zone[0], 2)} to ${show(light.zone[1], 2)} au.`}</span>}
      </p>
    </>
  );
}

/** The window that adds a star, a planet or a moon, or changes one. */
export function OwnBodyDialog() {
  const s = useStore(), ask = s.ownBodyFor;
  const sys = ask ? ownSystemOn(s.world?.get('map_space', ask.spaceId)) : null;
  if (!ask || !sys) return null;
  return <BodyForm key={`${ask.spaceId}:${ask.kind}:${ask.id ?? 'new'}`} ask={ask} sys={sys} close={() => s.set({ dialog: null, ownBodyFor: null })} />;
}

function BodyForm({ ask, sys, close }: { ask: OwnBodyAsk; sys: OwnSystem; close: () => void }) {
  const s = useStore();
  const was = ask.id !== undefined ? sys.bodies.find((b) => b.id === ask.id) ?? null : null;
  const kind = was?.kind ?? ask.kind, word = KIND_WORD[kind];
  const stars = sys.bodies.filter((b) => b.kind === 'star' && b.id !== was?.id), planets = sys.bodies.filter((b) => b.kind === 'planet');
  // (A new star where there is one already is offered a place away from the middle; a new moon, the planet asked for.)
  const start: OwnBody = was ?? { ...bodyFrom(sys, { kind, name: '', ...(ask.around !== undefined ? { around: ask.around } : {}) }), id: -1 };
  // (D507, space-35) A new body's first name is one no other body has.
  // (space-36, D541) A planet round a named star is named after it with b, c, d (as astronomers do); else 'Planet 2'.
  const [name, setName] = useState(() => was?.name ?? (() => {
    const taken = new Set(sys.bodies.map((b) => b.name));
    const star = kind === 'planet' ? sys.bodies.find((b) => b.kind === 'star' && (start.around ? b.id === start.around : true)) : undefined;
    if (star && star.name.trim()) for (const c of 'bcdefghijklmnopqrstuvwxyz') { const x = `${star.name.trim()} ${c}`; if (!taken.has(x)) return x; }
    const Word = word[0].toUpperCase() + word.slice(1);
    let n = sys.bodies.filter((b) => b.kind === kind).length + 1, x = `${Word} ${n}`;
    while (taken.has(x)) x = `${Word} ${++n}`;
    return x;
  })());
  const [around, setAround] = useState(start.around || (kind === 'moon' ? planets[0]?.id ?? 0 : 0));
  const [orbit, setOrbit] = useState(() => orbitForm(kind, start.orbit));
  const [radius, setRadius] = useState(show(start.radiusKm, 7));
  const [color, setColor] = useState(start.color);
  const [cls, setCls] = useState(start.star ?? 'G');
  // (Never by itself: a map is made only when asked for, each time.)
  const [map, setMap] = useState(false);
  const given: NewBody = { kind, name, around, orbit: orbitFromForm(kind, orbit), ...(kind === 'star' ? { star: cls } : { radiusKm: num(radius), color }) };
  const body: OwnBody = { ...bodyFrom(sys, given), id: was?.id ?? -1 };
  const problem = bodyProblem(sys, body);
  const noMap = kind === 'star' ? null : problem ? null : mapProblem(sys, { ...body, orbit: orbitOf(body.orbit) });
  const go = () => {
    if (problem) return;
    if (was) { if (s.execute((w) => changeOwnBody(w, ask.spaceId, was.id, { name, around, orbit: given.orbit, ...(kind === 'star' ? { star: cls } : { radiusKm: num(radius), color }) }))) close(); return; }
    const wantMap = kind !== 'star' && map && !noMap;
    const made = s.execute((w) => addOwnBody(w, ask.spaceId, given, { map: wantMap, seed: newSeed() }));
    if (!made) return;
    s.set({ selection: { kind: 'star', id: made.id } });
    // (space-39, D542) A new moon is hidden in its planet's dot from afar: the view goes close to its planet.
    if (kind === 'moon' && around) bringSpaceViewTo(around);
    if (made.map) { const mapId = made.map; s.result(`“${name.trim()}” has its own map now, made by the planet maker for this orbit and size.`, { label: 'Open its map', run: () => store.openMap(mapId) }); }
    close();
  };
  return (
    <Modal title={was ? `Change ${was.name}` : `Add a ${word}`} onClose={close}>
      <div className="link-form" data-testid="own-body-dialog">
        <label>Name<input autoFocus value={name} onFocus={(e) => e.target.select()} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') go(); }} data-testid="own-body-name" /></label>
        {kind === 'star' && <label>What kind of star
          <select value={cls} onChange={(e) => setCls(e.target.value)} data-testid="own-body-star">
            {STAR_CLASSES.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.massSun === 1 ? 'as heavy as the Sun' : c.massSun < 1 ? `${Math.round(c.massSun * 100)}% as heavy as the Sun` : `${c.massSun} times as heavy as the Sun`}</option>)}
          </select>
        </label>}
        {kind === 'planet' && stars.length > 0 && (stars.length > 1 || stars[0].orbit.au > 0 || around !== 0) && <label>Goes round
          <select value={around} onChange={(e) => setAround(Number(e.target.value))} data-testid="own-body-around">
            <option value={0}>The middle of the system</option>
            {stars.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>}
        {kind === 'moon' && <label>Goes round the planet
          <select value={around} onChange={(e) => setAround(Number(e.target.value))} data-testid="own-body-around">
            {planets.map((b) => <option key={b.id} value={b.id}>{b.name}{b.orbit.au > 0 ? `, ${show(b.orbit.au, 3)} au out` : ''}</option>)}
          </select>
        </label>}
        <OrbitFields kind={kind} form={orbit} set={setOrbit} sys={sys} body={body} />
        {kind !== 'star' && <div className="own-orbit">
          <label title={kind === 'moon' ? 'The Moon: 1,737 km' : 'The Earth: 6,371 km; Mars 3,390; Jupiter 69,911'}>Radius, km
            <input type="number" min="1" step="any" value={radius} onChange={(e) => setRadius(e.target.value)} data-testid="own-body-radius" />
          </label>
          <label>Colour on this map<input type="color" value={color} onChange={(e) => setColor(e.target.value)} data-testid="own-body-colour" /></label>
        </div>}
        {!was && kind !== 'star' && <>
          <label className="check" title="Makes an Earth-like map for this size and orbit.">
            <input type="checkbox" checked={map && !noMap} disabled={!!noMap} onChange={(e) => setMap(e.target.checked)} data-testid="own-body-map" /> Make its map too
          </label>
          {(noMap || map) && <p className="muted small-note own-year" data-testid="own-body-map-note">{noMap ?? (map ? `A planet map called “${name.trim() || `New ${word}`}” is made with it by the planet maker, for this orbit, star and size, and linked to it.` : <>Without one for now.{'\u00a0'}<Help text="Or later, from its panel." /></>)}</p>}
        </>}
        {problem && <p className="muted small-note" data-testid="own-body-problem">{problem}</p>}
        <div className="modal-actions"><button onClick={close}>Cancel</button><button className="primary" disabled={!!problem} onClick={go} data-testid="own-body-ok">{was ? 'Change' : `Add a ${word}`}</button></div>
      </div>
    </Modal>
  );
}

/** A body removed, said with what went with it. */
export function removeBodyNow(spaceId: string, id: number): void {
  const s = store, body = ownSystemOn(s.world?.get('map_space', spaceId))?.bodies.find((b) => b.id === id);
  if (!body) return;
  const done = s.execute((w) => removeOwnBody(w, spaceId, id));
  if (!done) return;
  if (s.selection?.kind === 'star' && s.selection.id === id) s.set({ selection: null });
  const moons = done.removed - 1;
  s.result(`“${body.name}” is removed${moons ? `, with its ${moons === 1 ? 'moon' : `${moons} moons`}` : ''}.${done.maps ? ` ${done.maps === 1 ? 'Its map stays' : 'Their maps stay'} in the project, linked to the system as a place of its own.` : ''} Undo (Ctrl+Z) brings it back.`);
}

/** A body's own map made by the planet maker, and said. */
export function makeBodyMapNow(spaceId: string, id: number): void {
  const s = store, body = ownSystemOn(s.world?.get('map_space', spaceId))?.bodies.find((b) => b.id === id);
  if (!body) return;
  const map = s.execute((w) => createBodyMap(w, spaceId, id, newSeed()));
  if (map) s.result(`“${body.name}” has its own map now, made by the planet maker for its orbit and size.`, { label: 'Open its map', run: () => s.openMap(map) });
}

/** The right-click menu on a solar system of the user's own: on a body (its own commands) or on empty space (what can be added). */
export function ownMenuItems(spaceId: string, id: number | null): MenuItem[] {
  const s = store, w = s.world, sys = ownSystemOn(w?.get('map_space', spaceId));
  if (!w || !sys) return [];
  const body = id === null ? null : sys.bodies.find((b) => b.id === id) ?? null;
  const add: MenuItem[] = [
    { label: 'Add a star…', run: () => s.askBody({ spaceId, kind: 'star' }), testId: 'own-menu-add-star' },
    { label: 'Add a planet…', run: () => s.askBody({ spaceId, kind: 'planet' }), testId: 'own-menu-add-planet' },
    { label: sys.bodies.some((b) => b.kind === 'planet') ? 'Add a moon…' : 'Add a moon… (add a planet first)', run: () => s.askBody({ spaceId, kind: 'moon' }), disabled: !sys.bodies.some((b) => b.kind === 'planet'), testId: 'own-menu-add-moon' },
  ];
  if (!body) return add;
  const maps = mapsOfThing(w, { body: body.id, name: body.name }, spaceId);
  return [
    { label: 'Change…', run: () => s.askBody({ spaceId, kind: body.kind, id: body.id }), testId: 'own-menu-change' },
    ...(body.kind === 'planet' ? [{ label: `Add a moon of ${body.name}…`, run: () => s.askBody({ spaceId, kind: 'moon', around: body.id }), testId: 'own-menu-add-moon-here' } as MenuItem] : []),
    ...(body.kind !== 'star' ? ['divider' as const,
      ...maps.slice(0, 3).map((m): MenuItem => ({ label: `Open its map: ${m.name}`, run: () => s.openMap(m.id), testId: 'own-menu-open-map' })),
      ...(maps.length ? [] : [{ label: 'Make its map', run: () => makeBodyMapNow(spaceId, body.id), disabled: !!mapProblem(sys, body), testId: 'own-menu-make-map' } as MenuItem]),
      { label: 'Link a map to it…', run: () => s.askLink({ mode: 'attach', thing: { body: body.id, name: body.name }, on: spaceId }), testId: 'own-menu-link-map' } as MenuItem] : []),
    'divider',
    { label: `Remove ${body.name}`, run: () => removeBodyNow(spaceId, body.id), danger: true, testId: 'own-menu-remove' },
    // (space-40, D546) On a planet its own "Add a moon of …" above says it; the rest under one heading.
    'divider', { heading: 'Add' }, ...add.slice(0, 2).map((m) => (typeof m === 'object' && 'label' in m ? { ...m, label: m.label.replace(/^Add a /, 'A ') } : m)),
    ...(body.kind === 'planet' ? [] : [typeof add[2] === 'object' && 'label' in add[2] ? { ...add[2], label: 'A moon…' } : add[2]]),
  ];
}

/** On the map of a solar system of the user's own: what can be added; and, while it holds nothing, what to do first. */
export function OwnBar({ spaceId }: { spaceId: string }) {
  const s = useStore(), sys = ownSystemOn(s.world?.get('map_space', spaceId));
  if (!sys) return null;
  const planets = sys.bodies.some((b) => b.kind === 'planet');
  // (D550, views-62) Stars, planets and moons are added in Map Studio; elsewhere the empty system says where.
  const studio = s.pageNow() === 'map';
  const buttons = (big: boolean) => !studio ? (big ? <button className="primary" onClick={() => s.jumpTo('map')} data-testid="own-to-studio">Add them in Map Studio <Icon name="open" size={12} /></button> : null) : <>
    <button className={big ? 'primary' : 'galaxy-render-button'} onClick={() => s.askBody({ spaceId, kind: 'star' })} data-testid={big ? 'own-first-star' : 'own-add-star'} title="A star: in the middle of the system, or going round it">+ Star</button>
    <button className={big ? '' : 'galaxy-render-button'} onClick={() => s.askBody({ spaceId, kind: 'planet' })} data-testid={big ? 'own-first-planet' : 'own-add-planet'} title="A planet on the Earth's orbit, or on one of your own">+ Planet</button>
    {!big && <button className="galaxy-render-button" disabled={!planets} onClick={() => s.askBody({ spaceId, kind: 'moon', ...(s.selection?.kind === 'star' && sys.bodies.find((b) => b.id === (s.selection as { id: number }).id)?.kind === 'planet' ? { around: (s.selection as { id: number }).id } : {}) })} data-testid="own-add-moon" title={planets ? 'A moon round one of the planets (the planet chosen, if one is)' : 'A moon goes round a planet: add a planet first'}>+ Moon</button>}
  </>;
  return <>
    {/* (mapstudio-87, D550 views-61) While it is empty the add buttons are in one place: the card in the middle. */}
    {studio && sys.bodies.length > 0 && <div className="galaxy-bar own-bar" onPointerDown={(e) => e.stopPropagation()} data-testid="own-bar">{buttons(false)}</div>}
    {!sys.bodies.length && <div className="own-empty" onPointerDown={(e) => e.stopPropagation()} data-testid="own-empty">
      <b>This solar system is empty.</b>
      <div className="own-empty-buttons">{buttons(true)}</div>
    </div>}
  </>;
}

/**
 * (D5004) A planet's map made with another star, orbit or size than the planet has in the system it is linked to now:
 * said in a line, each with a button that gives the map what the system has, as one step. Not pressed, nothing changes.
 * `own`: on the planet's own map; else at the planet in the system.
 */
export function BodyNewsLines({ mapId, own }: { mapId: string; own?: boolean }) {
  const s = useStore(), w = s.world!, sp = w.get('map_space', mapId), on = sp ? linkOf(w, sp)?.on : null;
  const news = useMemo(() => bodyNews(w, sp), [w, sp?.settings, on?.settings]);
  const [busy, setBusy] = useState(false);
  if (!sp || !news) return null;
  const { climate, size } = news, km = (v: number) => Math.round(v).toLocaleString('en-GB');
  const take = async (what: 'climate' | 'size') => {
    setBusy(true);
    // (Its land as it is kept with the project, read before its light changes: that land then stays, whichever version
    // of the software made it. Its own map draws it at once, and so keeps it with the new climate; from the system's
    // map that is done here.)
    const def = what === 'climate' ? simOf(sp) : null, kept = def ? await simFoundation(def, { keptOnly: true }).catch(() => 'none') : 'none';
    setBusy(false);
    if (!s.execute((wd) => takeFromSystem(wd, mapId, what)) || own) return;
    const now = kept === 'none' ? null : simOf(store.world?.get('map_space', mapId));
    if (now) void simFoundation(now).catch(() => undefined);
    s.result(`The map of “${sp.name}” has this ${what === 'size' ? 'size' : 'light and year'} now.`, { label: 'Open its map', run: () => store.openMap(mapId) });
  };
  // (Only what reads otherwise.)
  const changes = climate ? ([['Light, times the Earth’s', (x) => share(x.light)], ['Its star', (x) => `${(Math.round((x.starK - 273) / 100) * 100).toLocaleString('en-GB')} °C`], ['Year', (x) => timeWords(x.days)], ['How stretched its orbit is', (x) => x.e.toFixed(2)]] as Array<[string, (x: BodyLight) => string]>)
    .map(([name, say]) => (say(climate.was) === say(climate.now) ? '' : `${name}: ${say(climate.was)} → ${say(climate.now)}. `)).join('') : '';
  const line = (id: 'climate' | 'size', what: string, button: string, title: string, problem: string | null) => (
    <div className="buttons" data-testid={`body-news-${id}`}>
      <span>{own ? `In ${news.on.name} its ${what} ${what.includes(' and ') ? 'are' : 'is'} different.` : `Made with a different ${what}.`}</span>
      <button className="small" disabled={busy || !!problem} onClick={() => void take(id)} title={problem ?? title} data-testid={`body-news-${id}-take`}>{button}</button>
    </div>
  );
  return <>
    {climate && line('climate', climate.light && climate.year ? 'light and year' : climate.light ? 'light' : 'year', 'Make its climate again',
      `${changes}Its temperature, seas, climate and colours are made again. Its land stays, and all that is drawn on it; its land in detail, if made, has to be made again. Undo (Ctrl+Z) brings the old ones back.`, climate.problem)}
    {size && line('size', 'size', 'Make new land at this size',
      `Radius: ${km(size.was)} → ${km(size.now)} km. It gets other continents and coasts; what is drawn on the map stays where it is. Undo (Ctrl+Z) brings the old land back.`, size.problem)}
  </>;
}

/** What a body's panel says of it on a solar system of the user's own, and what can be done with it. */
export function OwnBodyFacts({ spaceId, id }: { spaceId: string; id: number }) {
  const s = useStore(), sys = ownSystemOn(s.world?.get('map_space', spaceId)), body = sys?.bodies.find((b) => b.id === id);
  if (!sys || !body) return null;
  const centre = sys.bodies.find((b) => b.id === body.around), at = placesAt(sys, s.time), here = at.get(id)!, there = centre ? at.get(centre.id)! : [0, 0, 0];
  const now = Math.hypot(here[0] - there[0], here[1] - there[1], here[2] - there[2]), days = periodDays(sys, body);
  const far = (au: number) => (body.kind === 'moon' ? `${Math.round(au * AU_KM).toLocaleString('en-GB')} km` : `${au < 10 ? au.toFixed(2) : au.toFixed(1)} au`);
  const from = centreName(sys, body), light = lightOf(sys, body);
  return (
    <>
      <table className="facts"><tbody>
        <tr><td>Kind</td><td data-testid="star-kind">{body.kind === 'star' ? starClassOf(body.star).name : body.kind === 'moon' ? `Moon of ${centre?.name ?? 'a planet'}` : 'Planet'}</td></tr>
        {body.orbit.au > 0 ? <>
          {/* (D549, properties-96) The astronomers' unit said in plain words too. */}
          <tr><td>Goes round</td><td data-testid="own-fact-around">{from}, {far(body.orbit.au)} away on average{body.kind !== 'moon' ? ` (${Number(body.orbit.au.toPrecision(2)).toLocaleString('en-GB')} times as far as the Earth from the Sun)` : ''}</td></tr>
          <tr><td title={`On ${fmt(s.time)}, the date viewed`}>Distance</td><td data-testid="star-distance">{far(now)} from {from === 'the middle of the system' ? 'the middle' : 'it'}</td></tr>
          <tr><td>Once round in</td><td data-testid="own-fact-year">{timeWords(days)}{body.orbit.days ? ' (set by you)' : ''}</td></tr>
        </> : <tr><td>Where</td><td data-testid="own-fact-around">In the middle of the system</td></tr>}
        {light && <tr><td>Light</td><td data-testid="own-fact-light">{light.earths >= 10 ? light.earths.toFixed(0) : light.earths >= 0.1 ? light.earths.toFixed(2) : light.earths.toPrecision(2)} times what the Earth gets</td></tr>}
        <tr><td>Radius</td><td>{Math.round(body.radiusKm).toLocaleString('en-GB')} km{body.kind !== 'star' ? ` (${(body.radiusKm / EARTH_RADIUS) < 0.1 ? (body.radiusKm / EARTH_RADIUS).toFixed(3) : (body.radiusKm / EARTH_RADIUS).toFixed(2)} of the Earth’s)` : ''}</td></tr>
      </tbody></table>
      {/* (D1202, Globe view) Its rings and look, on the globe. */}
      <GlobeLookButton spaceId={spaceId} body={body} />
      {/* (space-38, D572) Its orbit shaped by hand too. */}
      {s.pageNow() === 'map' && body.kind !== 'star' && body.orbit.au > 0 && <p className="muted small-note" data-testid="own-body-drag-hint">Drag it on the map: along its orbit to move it there, out or in to change its distance.</p>}
      {s.pageNow() === 'map' && <div className="link-actions">
        <button className="small" onClick={() => s.askBody({ spaceId, kind: body.kind, id })} data-testid="own-body-change">Change…</button>
        {body.kind === 'planet' && <button className="small" onClick={() => s.askBody({ spaceId, kind: 'moon', around: id })} title={`A moon of ${body.name}`} data-testid="own-body-add-moon">+ Moon</button>}
      </div>}
      {/* (D547, properties-49) Removing looks as deleting does everywhere: a red button at the foot (in Map Studio, where the system is built). */}
      {s.pageNow() === 'map' && <button className="danger" onClick={() => removeBodyNow(spaceId, id)} data-testid="own-body-remove" title={body.kind === 'planet' ? 'Removes it and its moons; Undo brings them back. Its map is kept.' : 'Removed from the system (Undo brings it back)'}>Remove {body.name}</button>}
    </>
  );
}

/** In the map's Properties (nothing chosen): what the system holds, each under what it goes round, and what can be added. */
export function OwnBodiesGroup() {
  const s = useStore(), sp = s.world?.get('map_space', s.spaceId), sys = ownSystemOn(sp);
  if (!sp || !sys) return null;
  const rows: Array<{ b: OwnBody; depth: number }> = [];
  const under = (id: number, depth: number) => { for (const b of sys.bodies.filter((x) => x.around === id).sort((p, q) => p.orbit.au - q.orbit.au)) { rows.push({ b, depth }); under(b.id, depth + 1); } };
  under(0, 0);
  return (
    <PropGroup id="map:own-system" title="Stars, planets and moons">
      {!rows.length && <div className="muted">Nothing yet.</div>}
      {rows.map(({ b, depth }) => (
        <div {...asRow} key={b.id} className="row own-row" style={{ paddingLeft: 6 + 14 * depth }} onClick={() => s.set({ selection: { kind: 'star', id: b.id } })} data-testid={`own-row-${b.name}`}>
          <span className="swatch" style={{ background: b.color }} />{b.name}<span className="muted"> · {b.kind === 'star' ? starClassOf(b.star).name.toLowerCase() : b.kind}{b.orbit.au > 0 ? `, ${b.kind === 'moon' ? `${Math.round(b.orbit.au * AU_KM).toLocaleString('en-GB')} km` : `${Number(b.orbit.au.toPrecision(3))} au`}` : ''}</span>
        </div>
      ))}
      {s.pageNow() === 'map' ? <div className="link-actions">
        <button className="small" onClick={() => s.askBody({ spaceId: sp.id, kind: 'star' })} data-testid="own-list-add-star">+ Star</button>
        <button className="small" onClick={() => s.askBody({ spaceId: sp.id, kind: 'planet' })} data-testid="own-list-add-planet">+ Planet</button>
        {/* (D549, properties-86) Greyed with its reason. */}
        <button className="small" disabled={!sys.bodies.some((b) => b.kind === 'planet')} title={sys.bodies.some((b) => b.kind === 'planet') ? undefined : 'A moon goes round a planet: add a planet first'} onClick={() => s.askBody({ spaceId: sp.id, kind: 'moon' })} data-testid="own-list-add-moon">+ Moon</button>
        {!sys.bodies.some((b) => b.kind === 'planet') && <span className="muted small-note">(add a planet first)</span>}
      </div> : <button className="link" onClick={() => s.jumpTo('map')} data-testid="own-list-to-studio">Add stars, planets and moons in Map Studio <Icon name="open" size={12} /></button>}
    </PropGroup>
  );
}

