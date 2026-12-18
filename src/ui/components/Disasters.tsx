// A disaster as one thing (D363), in Properties when it is chosen (clicked on the map with Select, or just placed):
// what and how large, where and when, its wind and where it lies, what of it is shown (its legend), its stages in
// time with a button to go to each, another shape, and taking it away. Dragging its mark on the map moves it.
import { useStore } from '../store.ts';
import * as cmd from '../../domain/commands.ts';
import { FIELD_TYPES, lifespan, type FieldType } from '../../domain/fields.ts';
import { oldLook, type DisasterLook } from '../../domain/disasters.ts';
import { disasterThings, disasterStages, disasterTemplate, spanText } from '../../domain/disaster-things.ts';
import type { Instant } from '../../core-time/index.ts';
import { compare } from '../../core-time/index.ts';
import { PropGroup } from '../shell/Group.tsx';
import { fmt, DateField, NumberField } from '../inputs.tsx';
import { STRIKE_SIZES, ACCIDENT_SIZES } from './Fields.tsx';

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
  if (!th) return <div className="panel" data-testid="disaster-panel"><h3>Disaster</h3><p className="muted">This disaster is no longer on the map.</p></div>;
  const t = disasterTemplate(th.kind), look = th.look ?? oldLook(th.kind);
  const ev = th.eventId ? w.get('event', th.eventId) : undefined;
  const update = (patch: Parameters<typeof cmd.updateDisaster>[2]) => s.execute((wd) => cmd.updateDisaster(wd, id, patch));
  const windy = t.wind;
  const stages = th.t ? disasterStages(th) : [];
  const age = th.t ? (s.time.day - th.t.day) + (s.time.ms - th.t.ms) / DAY_MS : NaN;
  return (
    <div className="panel disaster-panel" data-testid="disaster-panel">
      <h3>{th.name}</h3>
      <p className="muted" data-testid="disaster-where">{place(th.at)}{th.t ? ` · ${fmt(th.t)}` : ''}{s.spaceId !== th.spaceId ? ' · on another map' : ''}</p>
      {!th.look && <p className="muted">Drawn the older way: choose a wind or the ground below to give it a shape of its own.</p>}
      <PropGroup id="disaster:what" title="Size, place and moment">
        <label className="inline" title={`From ${t.size.min} to ${t.size.max}`}>{t.size.label}
          <NumberField min={t.size.min} max={t.size.max} step={t.size.step} value={th.size} onCommit={(v) => update({ size: v })} testId="disaster-sel-size" /> {t.size.unit}
        </label>
        {th.kind === 'nuclear' && <div className="buttons">{STRIKE_SIZES.map(([v, label, hint]) => <button key={v} className={`small ${th.size === v ? 'on' : ''}`} onClick={() => update({ size: v })} title={hint} data-testid={`disaster-sel-yield-${v}`}>{label}</button>)}</div>}
        {th.kind === 'nuclear' && look.burst && <>
          <label className="inline" title="In the air: the blast spreads farthest, little fallout. On the ground: a crater, the blast reaches less far, heavy fallout downwind.">Burst
            <select value={look.burst} onChange={(e) => update({ burst: e.target.value as 'air' | 'ground' })} data-testid="disaster-sel-burst">
              <option value="air">in the air</option><option value="ground">on the ground</option>
            </select>
          </label>
          <label className="inline" title="As it looks, each stage in its time; or as a map: rings for how far each effect reaches, with a legend (its fallout and smoke stay)">Look
            <select value={look.rings ? 'rings' : 'real'} onChange={(e) => update({ rings: e.target.value === 'rings' })} data-testid="disaster-sel-style">
              <option value="real">realistic</option><option value="rings">map rings</option>
            </select>
          </label>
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
        {(th.kind === 'earthquake' || th.kind === 'meteor' || th.kind === 'volcano' || th.kind === 'wildfire' || th.kind === 'flood') && !th.look?.stages && <div className="buttons"><button className="small" onClick={() => update({ stages: true })} title={({ earthquake: 'Give it its fault, shaking, seismic waves and aftershocks', meteor: 'Give it its shock waves', volcano: 'Give it its eruption cloud, its ash on the ground and its shock waves', wildfire: 'Give it the burnt land it leaves', flood: 'Let its water stop along the lie of the land, not on a circle' } as Record<string, string>)[th.kind] + ' (one step, which can be undone)'} data-testid="disaster-sel-staged">Show it in stages</button></div>}
        {th.kind === 'accident' && <div className="buttons">{ACCIDENT_SIZES.map(([v, label, hint]) => <button key={v} className={`small ${th.size === v ? 'on' : ''}`} onClick={() => update({ size: v })} title={hint} data-testid={`disaster-sel-release-${v}`}>{label}</button>)}</div>}
        {(th.kind === 'nuclear' || th.kind === 'accident') && <>
          <label className="check inline" title="A closed zone and a no-go zone round it, with the warning sign, staying on the map for years (an accident's for decades)">
            <input type="checkbox" checked={!!th.look?.zones} onChange={(e) => update({ zones: e.target.checked })} data-testid="disaster-sel-zones" /> Danger zones
          </label>
          <label className="check inline" title="A rare look: its radiation in the air too, drifting with the winds for days, thinning as it spreads">
            <input type="checkbox" checked={!!th.look?.air} disabled={!th.parts.some((p) => p.type === 'airborne') && !(th.kind === 'nuclear' && look.burst)} onChange={(e) => update({ air: e.target.checked })} data-testid="disaster-sel-air" /> Radiation in the air
          </label>
        </>}
        {th.kind === 'nuclear' && !look.burst && <div className="buttons"><button className="small" onClick={() => update({ burst: 'air' })} title="Give it the flash, fireball, shock wave and mushroom cloud of a strike placed now, with its fires' smoke (one step, which can be undone)" data-testid="disaster-sel-stages">Show it in stages</button></div>}
        <p className="muted">To move it, drag its mark on the map (with Select or the Disasters tool).</p>
        {th.t && (
          <label title={th.ownEvent ? 'When it strikes: its event starts then' : `When it strikes, within "${ev?.name ?? 'its event'}"`}>Strikes on
            <DateField value={th.t} onChange={(v) => { if (v && compare(v, th.t!) !== 0) s.execute((wd) => cmd.retimeDisaster(wd, id, v)); }} testId="disaster-sel-date" />
          </label>
        )}
        <div className="buttons">
          {th.t && compare(th.t, s.time) !== 0 && <button className="small" onClick={() => s.execute((wd) => cmd.retimeDisaster(wd, id, s.time))} title="It strikes at the date viewed instead" data-testid="disaster-sel-now">Strike on {fmt(s.time)}</button>}
          {ev && <button className="small" onClick={() => s.set({ selection: { kind: 'event', id: ev.id }, multi: null })} title={th.ownEvent ? 'Its event: its name, description, type and groups' : `The event it is part of: "${ev.name}"`} data-testid="disaster-sel-event">Its event…</button>}
        </div>
      </PropGroup>
      <PropGroup id="disaster:look" title="Wind and ground">
        <label className="inline" title="Where it lies: over land and sea, on land only (it stops at the coast), or at sea only. Smoke, ash, dust and fallout in the air go over both.">Over
          <select value={look.ground} onChange={(e) => update({ ground: e.target.value as DisasterLook['ground'] })} data-testid="disaster-sel-ground">
            <option value="all">land and sea</option><option value="land">land only</option><option value="sea">sea only</option>
          </select>
        </label>
        {windy && (
          <label className="inline" title="No wind: its smoke, ash or fallout spreads round it as a cloud. Steady: carried one way. Changing: a natural drift that wavers and bends.">Wind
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
          <button className="small" onClick={() => s.execute((wd) => cmd.reshapeSources(wd, th.parts.map((p) => p.featureId), 1 + Math.floor(Math.random() * 999_983)))} title="Another shape of its own (one step, which can be undone)" data-testid="disaster-sel-reshape">Another shape</button>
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
        {th.crater && <p className="muted">Its crater stays in the terrain for good.</p>}
      </PropGroup>
      {th.t && (
        <PropGroup id="disaster:stages" title="Its stages in time">
          {stages.map((st, i) => {
            const now = Number.isFinite(age) && Math.abs(age - st.days) < 1e-6;
            return (
              <div key={i} className={`row disaster-stage ${now ? 'sel' : ''}`} onClick={() => s.setTime(daysAfter(th.t!, st.days))} title={`Go to ${fmt(daysAfter(th.t!, st.days))}`} data-testid={`disaster-sel-stage-${i}`}>
                <span className="disaster-stage-name">{st.name}</span>
                <span className="muted">{st.days > 0 ? `after ${spanText(st.days)}` : fmt(th.t!)}</span>
              </div>
            );
          })}
          <p className="muted" data-testid="disaster-sel-age">{!Number.isFinite(age) ? '' : age < 0 ? `The date viewed is ${spanText(-age)} before it strikes.` : age === 0 ? 'The date viewed is the moment it strikes.' : `The date viewed is ${spanText(age)} after it strikes.`}</p>
        </PropGroup>
      )}
      <button className="danger" onClick={() => { s.execute((wd) => cmd.removeDisaster(wd, id)); s.set({ selection: null }); }} title={th.ownEvent ? 'Its conditions, its crater and its event (one step, which can be undone)' : 'Its conditions and its crater; the event it is part of stays (one step, which can be undone)'} data-testid="disaster-sel-remove">Remove the disaster</button>
    </div>
  );
}
