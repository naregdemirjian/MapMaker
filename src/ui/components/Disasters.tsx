// A disaster as one thing (D363), in Properties when it is chosen (clicked on the map with Select, or just placed):
// what and how large, where and when, its wind and where it lies, what of it is shown (its legend), its stages in
// time with a button to go to each, another shape, and taking it away. Dragging its mark on the map moves it.
import { useStore } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { FIELD_TYPES, lifespan, type FieldType } from '../../domain/fields.ts';
import { oldLook, asOffered, type DisasterLook } from '../../domain/disasters.ts';
import { buildingsTaken, markTakenGone, takesSomething, disasterYear } from '../../domain/flat-disasters.ts';
import { whereOnFlat } from '../../domain/flat.ts';
import { useState } from 'react';
import { disasterThings, disasterStages, disasterTemplate, spanText } from '../../domain/disaster-things.ts';
import { setWords, setStrikes } from '../../domain/disaster-sets.ts';
import { KIND_LOOKS, sizeSpan } from '../../domain/disaster-looks.ts';
import type { Instant } from '../../core-time/index.ts';
import { compare } from '../../core-time/index.ts';
import { PropGroup } from '../shell/Group.tsx';
import { Help } from './Help.tsx';
import { fmt, DateField, NumberField } from '../inputs.tsx';
import { STRIKE_SIZES, ACCIDENT_SIZES, FLAT_STRIKE_SIZES } from './Fields.tsx';
import { asRow } from '../rows.ts';
import { DisasterLooks } from './DisasterLooks.tsx';

const DAY_MS = 86_400_000;
/** A moment so many days after another. */
export function daysAfter(t: Instant, days: number): Instant {
  const ms = t.ms + Math.round(days * DAY_MS), d = Math.floor(ms / DAY_MS);
  return { day: t.day + d, ms: ms - d * DAY_MS };
}

/** A field's colours from little to most, as a strip. */
export function rampStrip(type: FieldType): string {
  const stops = FIELD_TYPES[type].ramp.filter((r) => r[0] > 0);
  return `linear-gradient(90deg, ${stops.map((r) => `rgba(${r[1]},${r[2]},${r[3]},${Math.max(0.5, r[4])}) ${Math.round(r[0] * 100)}%`).join(', ')})`;
}

/** (D549, properties-116) Compass points beside the degrees: the eight, and the degrees each stands for. */
const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
function Compass({ deg, half, onPick }: { deg: number; half?: boolean; onPick: (d: number) => void }) {
  const n = half ? 4 : 8, i = Math.round(((deg % 360) + 360) % 360 / 45) % n, exact = Math.abs((((deg % 360) + 360) % 360) - i * 45) < 0.5;
  const names = half ? ['N–S', 'NE–SW', 'E–W', 'SE–NW'] : POINTS;
  return <select className="compass" value={exact ? String(i) : ''} onChange={(e) => e.target.value !== '' && onPick(Number(e.target.value) * 45)} title="Or choose a compass point">
    {!exact && <option value="">…</option>}
    {names.map((p, k) => <option key={p} value={k}>{p}</option>)}
  </select>;
}

const place = (at: [number, number]) => `${Math.abs(at[1]).toFixed(2)}° ${at[1] >= 0 ? 'N' : 'S'}, ${Math.abs(at[0]).toFixed(2)}° ${at[0] >= 0 ? 'E' : 'W'}`;

export function DisasterPanel({ id }: { id: string }) {
  const s = useStore();
  const w = s.world!;
  const th = disasterThings(w).get(id);
  if (!th) return <div className="panel" data-testid="disaster-panel"><h3>Disaster</h3><p className="muted">Gone from the map.</p></div>;
  const t = disasterTemplate(th.kind), look = th.look ?? oldLook(th.kind);
  // (D647) Placed on a flat map: sized there, its place in the map's own lengths, what it took marked gone when asked.
  const flat = !!th.look?.flat, ts = asOffered(t, flat), sp = w.get('map_space', th.spaceId);
  const where = flat && sp ? whereOnFlat(sp, th.at[0], th.at[1]) : place(th.at);
  const ev = th.eventId ? w.get('event', th.eventId) : undefined;
  const update = (patch: Parameters<typeof cmd.updateDisaster>[2]) => s.execute((wd) => cmd.updateDisaster(wd, id, patch));
  const windy = t.wind;
  const stages = th.t ? disasterStages(th) : [];
  const age = th.t ? (s.time.day - th.t.day) + (s.time.ms - th.t.ms) / DAY_MS : NaN;
  // (D13001) A strike on a round map has ready-made looks: their row first; one with a look named keeps its older settings under "More settings".
  // (D13004: every kind on a round map has the row of looks.)
  const looks = !flat, named = looks && !!th.look?.appearance;
  const More = named ? MoreSettings : Plain;
  // (D13002) Many strikes brushed at once are one thing: an attack, with one row of looks; pressed as one, changed as one.
  const set = th.set;
  const over = set ? setStrikes(set).span : 0;
  return (
    <div className="panel disaster-panel" data-testid="disaster-panel">
      <h3>{set ? (th.kind === 'nuclear' ? setWords(set.count) : `${set.count.toLocaleString('en')} ${set.count === 1 ? KIND_LOOKS[th.kind].one : KIND_LOOKS[th.kind].many} brushed at once`) : th.name}</h3>
      {set
        ? <p className="muted" data-testid="disaster-where">{sizeSpan(th.kind, set.least, set.most)}{th.t ? ` · from ${fmt(th.t)}` : ''}{over > 0 ? ` · over ${spanText(over)}` : ''}{s.spaceId !== th.spaceId ? ' · on another map' : ''}</p>
        : <p className="muted" data-testid="disaster-where">{where}{th.t ? ` · ${fmt(th.t)}` : ''}{s.spaceId !== th.spaceId ? ' · on another map' : ''}</p>}
      {/* (D13009) One of them can be made a thing of its own. */}
      {set && named && set.count > 1 && <p className="muted small-note" data-testid="disaster-take-out">Alt+click one of them on the map to take it out: it is then one of its own (its own look, moved or deleted by itself), and the rest stay together.</p>}
      {!th.look && !looks && <p className="muted">Drawn the older way: choose a wind or the ground below to give it a shape of its own.</p>}
      {looks && <DisasterLooks th={th} />}
      <PropGroup id="disaster:what" title={set ? 'Its moment' : 'Size, place and moment'}>
        {!set && <label className="inline" title={`From ${ts.size.min} to ${ts.size.max}`}>{ts.size.label}
          <NumberField min={ts.size.min} max={ts.size.max} step={ts.size.step} value={th.size} onCommit={(v) => update({ size: v })} testId="disaster-sel-size" /> {ts.size.unit}
        </label>}
        {th.kind === 'nuclear' && !set && <div className="buttons">{(flat ? FLAT_STRIKE_SIZES : STRIKE_SIZES).map(([v, label, hint]) => <button key={v} className={`small ${th.size === v ? 'on' : ''}`} onClick={() => update({ size: v })} title={hint} data-testid={`disaster-sel-yield-${v}`}>{label}</button>)}</div>}
        {th.kind === 'nuclear' && look.burst && !set && <>
          <label className="inline" title="Air: widest blast, little fallout. Ground: a crater, heavy fallout downwind.">Burst
            <select value={look.burst} onChange={(e) => update({ burst: e.target.value as 'air' | 'ground' })} data-testid="disaster-sel-burst">
              <option value="air">in the air</option><option value="ground">on the ground</option>
            </select>
          </label>
          {!named && <label className="inline" title="Realistic stages, or map rings of each effect's reach with a legend.">Look
            <select value={look.rings ? 'rings' : 'real'} onChange={(e) => update({ rings: e.target.value === 'rings' })} data-testid="disaster-sel-style">
              <option value="real">realistic</option><option value="rings">map rings</option>
            </select>
          </label>}
        </>}
        {th.kind === 'earthquake' && (
          <label className="inline" title="The way the fault that broke runs: 0 north-south, 90 east-west">Fault runs
            <NumberField min={0} max={179} step={15} value={th.windDeg % 180} onCommit={(v) => update({ windDeg: v })} testId="disaster-sel-fault" /> ° <Compass deg={th.windDeg % 180} half onPick={(v) => update({ windDeg: v })} />
          </label>
        )}
        {(th.kind === 'earthquake' || th.kind === 'meteor') && (
          <label className="check inline" title="A tsunami: its waves crossing the sea for hours, at sea only">
            <input type="checkbox" checked={!!th.look?.tsunami} onChange={(e) => update({ tsunami: e.target.checked })} data-testid="disaster-sel-tsunami" /> Tsunami
          </label>
        )}
        {(th.kind === 'earthquake' || th.kind === 'meteor' || th.kind === 'volcano' || ((th.kind === 'wildfire' || th.kind === 'flood') && !flat)) && !th.look?.stages && (!named || (th.kind === 'wildfire' && th.look?.appearance === 'symbol')) && <div className="buttons"><button className="small" onClick={() => update({ stages: true })} title={({ earthquake: 'Give it its fault, shaking, seismic waves and aftershocks', meteor: 'Give it its shock waves', volcano: 'Give it its eruption cloud, its ash on the ground and its shock waves', wildfire: 'Give it the burnt land it leaves', flood: 'Let its water stop along the lie of the land, not on a circle' } as Record<string, string>)[th.kind] + ''} data-testid="disaster-sel-staged">Show it in stages</button></div>}
        {th.kind === 'accident' && <div className="buttons">{ACCIDENT_SIZES.map(([v, label, hint]) => <button key={v} className={`small ${th.size === v ? 'on' : ''}`} onClick={() => update({ size: v })} title={hint} data-testid={`disaster-sel-release-${v}`}>{label}</button>)}</div>}
        {(th.kind === 'nuclear' || th.kind === 'accident') && !named && !set && <>
          <label className="check inline" title="Closed and no-go zones with warning signs, for years (accidents: decades).">
            <input type="checkbox" checked={!!th.look?.zones} onChange={(e) => update({ zones: e.target.checked })} data-testid="disaster-sel-zones" /> Danger zones
          </label>
          <label className="check inline" title="Radiation drifting with the winds for days, thinning out.">
            <input type="checkbox" checked={!!th.look?.air} disabled={!th.parts.some((p) => p.type === 'airborne') && !(th.kind === 'nuclear' && look.burst)} onChange={(e) => update({ air: e.target.checked })} data-testid="disaster-sel-air" /> Radiation in the air
          </label>
        </>}
        {th.kind === 'nuclear' && !look.burst && !set && <div className="buttons"><button className="small" onClick={() => update({ burst: 'air' })} title="Adds the flash, fireball, shock wave, mushroom cloud and fires' smoke." data-testid="disaster-sel-stages">Show it in stages</button></div>}
        {set
          ? <p className="muted" data-testid="disaster-set-note">Its strikes stay where they were brushed, with their sizes. To change those, delete it and brush again.</p>
          : <p className="muted">How to move it{'\u00a0'}<Help text="Drag its mark on the map to move it (Select or Disasters tool)." /></p>}
        {th.t && (
          <label title={set ? 'When its first strike falls; the others keep their time after it' : th.ownEvent ? 'When it strikes: its event starts then' : `When it strikes, within "${ev?.name ?? 'its event'}"`}>{set ? 'Begins on' : 'Strikes on'}
            <DateField value={th.t} onChange={(v) => { if (v && compare(v, th.t!) !== 0) s.execute((wd) => cmd.retimeDisaster(wd, id, v)); }} testId="disaster-sel-date" />
          </label>
        )}
        <div className="buttons">
          {th.t && compare(th.t, s.time) !== 0 && <button className="small" onClick={() => s.execute((wd) => cmd.retimeDisaster(wd, id, s.time))} title="It strikes at the date viewed instead" data-testid="disaster-sel-now">Strike on {fmt(s.time)}</button>}
          {ev && <button className="small" onClick={() => s.set({ selection: { kind: 'event', id: ev.id }, multi: null })} title={th.ownEvent ? 'Its event: its name, description, type and groups' : `The event it is part of: "${ev.name}"`} data-testid="disaster-sel-event">Its event…</button>}
        </div>
      </PropGroup>
      {!set && <More>
      <PropGroup id="disaster:look" title="Wind and ground">
        <label className="inline" title="Smoke, ash, dust and fallout in the air cross both anyway.">Over
          <select value={look.ground} onChange={(e) => update({ ground: e.target.value as DisasterLook['ground'] })} data-testid="disaster-sel-ground">
            {!look.flat && <option value="nature">each part where it belongs</option>}<option value="all">land and sea</option><option value="land">land only</option><option value="sea">sea only</option>
          </select>
        </label>
        {windy && (
          <label className="inline" title="None: a cloud all round. Steady: one way. Changing: a wavering drift.">Wind
            <select value={look.wind} onChange={(e) => update({ wind: e.target.value as DisasterLook['wind'] })} data-testid="disaster-sel-wind-kind">
              <option value="none">none</option><option value="steady">steady</option><option value="changing">changing</option>
            </select>
          </label>
        )}
        {windy && look.wind !== 'none' && (
          <label className="inline" title="The direction the wind carries its plume: 0 north, 90 east, 180 south, 270 west">towards
            <NumberField min={0} max={359} step={15} value={th.windDeg} onCommit={(v) => update({ windDeg: v })} testId="disaster-sel-wind" /> ° <Compass deg={th.windDeg} onPick={(v) => update({ windDeg: v })} />
          </label>
        )}
        <div className="buttons">
          <button className="small" onClick={() => s.execute((wd) => cmd.reshapeSources(wd, th.parts.map((p) => p.featureId), 1 + Math.floor(Math.random() * 999_983)))} title="A new random shape." data-testid="disaster-sel-reshape">Another shape</button>
        </div>
      </PropGroup>
      <PropGroup id="disaster:shown" title="What is shown">
        {th.parts.map((p) => {
          const life = lifespan(p.source);
          return (
            <label key={p.featureId} className="check disaster-part" title={`${FIELD_TYPES[p.type].name}: ${FIELD_TYPES[p.type].about.toLowerCase()} (full colour at ${FIELD_TYPES[p.type].full} ${FIELD_TYPES[p.type].unit})`}>
              <input type="checkbox" checked={!p.source.hidden} onChange={(e) => s.execute((wd) => cmd.showDisasterPart(wd, id, p.part, e.target.checked))} data-testid={`disaster-sel-part-${p.part}`} />
              <span className="disaster-ramp" style={{ background: rampStrip(p.type) }} />
              <span className="disaster-part-name">{p.name.charAt(0).toUpperCase() + p.name.slice(1)}</span>
              <span className="muted disaster-part-life">{life > 36500 ? 'stays' : spanText(life)}</span>
            </label>
          );
        })}
        {th.crater && <p className="muted">Crater stays for good.</p>}
      </PropGroup>
      {th.t && (
        <PropGroup id="disaster:stages" title="Its stages in time">
          {stages.map((st, i) => {
            const now = Number.isFinite(age) && Math.abs(age - st.days) < 1e-6;
            return (
              <div {...asRow} key={i} className={`row disaster-stage ${now ? 'sel' : ''}`} onClick={() => s.setTime(daysAfter(th.t!, st.days))} title={`Go to ${fmt(daysAfter(th.t!, st.days))}`} data-testid={`disaster-sel-stage-${i}`}>
                <span className="disaster-stage-name">{st.name}</span>
                <span className="muted">{st.days > 0 ? `after ${spanText(st.days)}` : fmt(th.t!)}</span>
              </div>
            );
          })}
          <p className="muted" data-testid="disaster-sel-age">{!Number.isFinite(age) ? '' : age < 0 ? `The date viewed is ${spanText(-age)} before it strikes.` : age === 0 ? "Date viewed: the strike's moment." : `The date viewed is ${spanText(age)} after it strikes.`}</p>
        </PropGroup>
      )}
      </More>}
      {flat && takesSomething(th) && <TakenGone id={id} flood={th.kind === 'flood'} />}
      <button className="danger" onClick={() => { s.execute((wd) => cmd.removeDisaster(wd, id)); s.set({ selection: null }); }} title={set ? (th.ownEvent ? 'Removes all its strikes and its event. One undo brings them back.' : 'Removes all its strikes; its event stays. One undo brings them back.') : th.ownEvent ? 'Removes it, its crater and event.' : 'Removes it and its crater; its event stays.'} data-testid="disaster-sel-remove">{set ? 'Delete the attack' : 'Delete the disaster'}</button>
    </div>
  );
}

/** (D13001) The older settings of a strike with a ready-made look: folded away until asked for. */
function MoreSettings({ children }: { children: React.ReactNode }) { return <PropGroup id="disaster:more" title="More settings" folded>{children}</PropGroup>; }
function Plain({ children }: { children: React.ReactNode }) { return <>{children}</>; }

/**
 * (D647) What a disaster on a flat map took, marked gone from its year only when asked: the buildings it ruined, burnt or
 * flooded deeper than a depth of the user's. One undo; the disaster itself stays as it is.
 */
let takenKept = { key: '', n: 0 };
function TakenGone({ id, flood }: { id: string; flood: boolean }) {
  const s = useStore();
  const [deep, setDeep] = useState(1);
  const th = disasterThings(s.world!).get(id);
  const year = th ? disasterYear(s.world!, th) : null;
  const key = `${s.world!.revision}|${id}|${deep}`;
  if (takenKept.key !== key) takenKept = { key, n: buildingsTaken(s.world!, id, deep).length };
  const n = takenKept.n;
  const what = flood ? 'flooded' : th?.kind === 'wildfire' ? 'burnt' : 'ruined';
  return (
    <PropGroup id="disaster:taken" title="What it took">
      {flood && <label className="inline" title="A building counts as taken where the water stood deeper than this at its middle, at its height">Deeper than
        <NumberField min={0} max={100} step={0.5} value={deep} onCommit={(v) => setDeep(Math.max(0, v))} testId="disaster-sel-deep" /> m
      </label>}
      <p className="muted" data-testid="disaster-sel-taken">{n ? `${n.toLocaleString('en')} building${n === 1 ? '' : 's'} standing in ${year} ${what} by it.` : `No building standing in ${year ?? 'its year'} ${what} by it.`}</p>
      <div className="buttons">
        <button className="small" disabled={!n} onClick={() => s.execute((wd) => markTakenGone(wd, id, deep))} title={`They stand in the years before ${year} and are gone from ${year} on (Built and Gone, in each one's settings). One undo takes it back.`} data-testid="disaster-sel-gone">Mark what it {what} as gone from {year}</button>
      </div>
    </PropGroup>
  );
}
