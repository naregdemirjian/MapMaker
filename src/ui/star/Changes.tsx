// Changing borders over time, in a star map's Territory mode: the panel of the tool that writes
// history (a wave, a war front, a retreat, a cession, a split, a merger, a change of reach), shown
// while its plan is looked at on the map; and how a change looks while it happens, for the map as a
// whole and for one event.
import { useEffect, useState } from 'react';
import { useStore, store } from '../store.ts';
import { DateField, NumberField, powersOf, fmt } from './StarPanels.tsx';
import { TextField } from './StarInspector.tsx';
import { type Instant, fromStore, compare } from '../../core-time/index.ts';
import { effectTime, parseJSON, type ClaimResolution } from '../../temporal-engine/engine.ts';
import {
  borderSettings, eventChangeLook, LIMITS, CHANGE_STYLES, CHANGE_EASES, type ChangeLook, type ChangeStyle, type ChangeEase,
} from '../../star-borders/settings.ts';
import { buildPlan, parseRecipe, storedAt, type Recipe, type StoredAt } from '../../star-borders/plan.ts';
import { waveRecipe, retreatRecipe } from './territory.ts';
import * as cmd from '../../domain/commands.ts';

const STYLE_WORDS: Record<ChangeStyle, { name: string; says: string }> = {
  flow: { name: 'Flow', says: 'The border slides from its old shape to the new.' },
  bloom: { name: 'Bloom', says: 'The new territory swells outward from the stars that changed hands.' },
  front: { name: 'Front line', says: 'A bright line sweeps across, with hatching behind it.' },
  fade: { name: 'Fade', says: 'The old colours dissolve into the new.' },
  cut: { name: 'Cut', says: 'The border changes at once.' },
};
const EASE_WORDS: Record<ChangeEase, string> = { smooth: 'Starts and ends gently', linear: 'At a steady pace', in: 'Starts gently', out: 'Ends gently' };
const TITLES: Record<Recipe['kind'], string> = { wave: 'Expand (wave)', retreat: 'Retreat', front: 'Attack (war front)', cession: 'Hand over stars', split: 'Break away', merge: 'Merge two powers', reach: 'Change of reach' };

const at = (v: StoredAt): Instant => fromStore(v[0], v[1]);

/** A number with a slider beside it. */
function Amount({ label, title, value, min, max, sliderMax, step, unit, onChange, testId }: { label: string; title?: string; value: number; min: number; max: number; sliderMax?: number; step: number; unit?: string; onChange: (v: number) => void; testId: string }) {
  return (
    <div className="slide" title={title}>
      <div className="slide-head"><span>{label}</span></div>
      <div className="slide-row">
        <input type="range" min={min} max={sliderMax ?? max} step={step} value={Math.min(value, sliderMax ?? max)} onChange={(e) => onChange(Number(e.target.value))} data-testid={testId} />
        <NumberField value={Number(value.toFixed(3))} min={min} max={max} step={step} onCommit={onChange} testId={`${testId}-number`} />
        <span className="unit muted">{unit ?? ''}</span>
      </div>
    </div>
  );
}

function Powers({ value, onChange, none, except, testId }: { value: string | null; onChange: (id: string | null) => void; none?: string; except?: string | null; testId: string }) {
  const s = useStore();
  return (
    <select value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} data-testid={testId}>
      {none !== undefined ? <option value="">{none}</option> : !value && <option value="">Choose a power…</option>}
      {powersOf(s.world!).filter((p) => p.id !== except).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
    </select>
  );
}

function Via({ value, onChange }: { value: 'space' | 'lanes'; onChange: (v: 'space' | 'lanes') => void }) {
  return (
    <label title="Whether it spreads freely in every direction, or only from star to star along the routes drawn in Stars mode (those open on the day it starts)">Travels
      <select value={value} onChange={(e) => onChange(e.target.value as 'space' | 'lanes')} data-testid="plan-via">
        <option value="space">Freely, straight through space</option>
        <option value="lanes">Only along routes</option>
      </select>
    </label>
  );
}

/** The panel of the open history-writing tool: what it needs to know, what it would do, and the buttons to play, accept or cancel it. */
export function GenPanel() {
  const s = useStore();
  const w = s.world!;
  const pv = s.planView, g = s.gen;
  if (!g || !pv) return null;
  const r = g.recipe, plan = pv.plan;
  const set = (patch: Partial<Recipe>) => s.patchGen(patch);
  const starName = (id: string) => s.scene.byId.get(id)?.name ?? '';
  const start = at(r.start);
  const sectors = s.scene.groups.filter((x) => x.style.sector);
  const otherSide = r.kind === 'cession' && s.engine ? buildPlan(w, s.engine, s.spaceId, { ...r, side: r.side === 1 ? -1 : 1 }, g.replaces).order.length : 0;
  const n = plan.order.length;
  return (
    <div className="panel gen" data-testid="plan-panel">
      <h3>{TITLES[r.kind]}{g.replaces ? ' (running it again)' : ''}</h3>
      {(r.kind === 'wave' || r.kind === 'retreat') && (
        <div className="seg" style={{ marginBottom: 10 }}>
          <button className={r.kind === 'wave' ? 'on' : ''} onClick={() => r.kind === 'retreat' && s.set({ gen: { ...g, recipe: { ...waveRecipe(r.power, r.towards), start: r.start, via: r.via } } })} data-testid="plan-wave">Spread out</button>
          <button className={r.kind === 'retreat' ? 'on' : ''} onClick={() => r.kind === 'wave' && s.set({ gen: { ...g, recipe: { ...retreatRecipe(r.power, r.origin), start: r.start, via: r.via } } })} data-testid="plan-retreat">Fall back</button>
        </div>
      )}
      <label>{r.kind === 'wave' || r.kind === 'retreat' || r.kind === 'front' ? 'Starts on' : 'On'}
        <DateField value={start} onChange={(t) => t && set({ start: storedAt(t) })} testId="plan-start" />
      </label>
      {compare(start, s.time) !== 0 && !s.timePlaying && <button className="link" onClick={() => set({ start: storedAt(s.time) })} data-testid="plan-start-now">Use the map's date ({fmt(s.time)})</button>}

      {r.kind === 'wave' && <>
        <label>Power<Powers value={r.power || null} onChange={(id) => set({ power: id ?? '' })} testId="plan-power" /></label>
        <div className="stat" data-testid="plan-origin">{r.origin ? <>From <b>{starName(r.origin)}</b><span className="muted">click another star to change</span></> : <span className="muted">Click the star it starts from.</span>}</div>
        <Amount label="How far it spreads" title="Stars within this distance of the starting star are taken, nearest first" value={r.range} min={1} max={400} sliderMax={60} step={0.5} unit="ly" onChange={(v) => set({ range: v })} testId="plan-range" />
        <label className="check"><input type="radio" checked={r.timing === 'speed'} onChange={() => set({ timing: 'speed' })} data-testid="plan-timing-speed" /> At a speed</label>
        {r.timing === 'speed' && <Amount label="Speed" value={r.speed} min={0.001} max={100} sliderMax={5} step={0.05} unit="ly/year" onChange={(v) => set({ speed: v })} testId="plan-speed" />}
        <label className="check"><input type="radio" checked={r.timing === 'end'} onChange={() => set({ timing: 'end', end: r.end ?? storedAt(fromStore(r.start[0] + 7305, r.start[1])) })} data-testid="plan-timing-end" /> Finishing by a date</label>
        {r.timing === 'end' && r.end && <label>Finishes by<DateField value={at(r.end)} onChange={(t) => t && set({ end: storedAt(t) })} testId="plan-end" /></label>}
        <Via value={r.via} onChange={(via) => set({ via })} />
        <label className="check" title="Leave other powers' stars alone"><input type="checkbox" checked={r.onlyFree} onChange={(e) => set({ onlyFree: e.target.checked })} data-testid="plan-only-free" /> Only take stars nobody holds</label>
      </>}

      {r.kind === 'retreat' && <>
        <label>Power<Powers value={r.power || null} onChange={(id) => set({ power: id ?? '' })} testId="plan-power" /></label>
        <div className="stat" data-testid="plan-origin">{r.towards ? <>Towards <b>{starName(r.towards)}</b><span className="muted">click another star to change</span></> : <span className="muted">Click the star it falls back towards.</span>}</div>
        <Amount label="Keeps the stars within" title="Stars nearer than this to that star are kept; the rest are let go, furthest first" value={r.keep} min={0} max={400} sliderMax={40} step={0.5} unit="ly" onChange={(v) => set({ keep: v })} testId="plan-keep" />
        <label>Ends on<DateField value={at(r.end)} onChange={(t) => t && set({ end: storedAt(t) })} testId="plan-end" /></label>
        <Via value={r.via} onChange={(via) => set({ via })} />
        <label>The stars it leaves go to<Powers value={r.giveTo} onChange={(id) => set({ giveTo: id })} none="Nobody" except={r.power} testId="plan-give-to" /></label>
      </>}

      {r.kind === 'front' && <>
        <label>Attacker<Powers value={r.attacker || null} onChange={(id) => set({ attacker: id ?? '' })} testId="plan-attacker" /></label>
        <label>Defender<Powers value={r.defender} onChange={(id) => set({ defender: id })} none="Whoever is in the way" except={r.attacker} testId="plan-defender" /></label>
        <label>The war ends on<DateField value={at(r.end)} onChange={(t) => t && set({ end: storedAt(t) })} testId="plan-end" /></label>
        <div className="stat" data-testid="plan-arrows">{r.arrows.length} {r.arrows.length === 1 ? 'arrow' : 'arrows'}<span className="muted">drag to redraw, Shift+drag to add</span></div>
        <Amount label="Width of the front" title="Only stars this close to an arrow fall. 0: every star the arrow passes, however far to the side" value={r.width} min={0} max={400} sliderMax={60} step={0.5} unit={r.width ? 'ly' : '(whole front)'} onChange={(v) => set({ width: v })} testId="plan-width" />
        <Via value={r.via} onChange={(via) => set({ via })} />
        <label className="check" title="The stars are shown as occupied while the war lasts, and change owner on the day it ends"><input type="checkbox" checked={r.occupy} onChange={(e) => set({ occupy: e.target.checked })} data-testid="plan-occupy" /> Occupied first; they change owner at the peace</label>
      </>}

      {r.kind === 'cession' && <>
        <label>From<Powers value={r.from || null} onChange={(id) => set({ from: id ?? '' })} testId="plan-from" /></label>
        <label>To<Powers value={r.to} onChange={(id) => set({ to: id })} none="Nobody" except={r.from} testId="plan-to" /></label>
        <label className="check"><input type="radio" checked readOnly /> The ringed side ({n} {n === 1 ? 'star' : 'stars'})</label>
        <button onClick={() => set({ side: r.side === 1 ? -1 : 1 })} data-testid="plan-side">Use the other side instead ({otherSide} {otherSide === 1 ? 'star' : 'stars'})</button>
      </>}

      {r.kind === 'split' && <>
        <label>Breaking away from<Powers value={r.from} onChange={(id) => set({ from: id, stars: [] })} none="Anyone (or nobody)" testId="plan-from" /></label>
        <div className="stat" data-testid="plan-picked"><b>{r.stars.length}</b> {r.stars.length === 1 ? 'star' : 'stars'} picked<span className="muted">click stars to add or remove them; Shift+drag loops many in (with Alt, out)</span></div>
        {sectors.length > 0 && <label>Or take a whole sector
          <select value="" onChange={(e) => { const grp = s.scene.groupById.get(e.target.value); if (grp) set({ stars: [...grp.members] }); }} data-testid="plan-sector"><option value="">Choose a sector…</option>{sectors.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        </label>}
        <label className="check"><input type="radio" checked={!r.into} onChange={() => set({ into: null })} data-testid="plan-into-new" /> They become a new power</label>
        {!r.into && <div className="two">
          <label>Its name<TextField value={r.name} allowEmpty placeholder="Name" onCommit={(name) => set({ name })} testId="plan-name" /></label>
          <label>Colour<input type="color" value={r.color} onChange={(e) => set({ color: e.target.value })} data-testid="plan-colour" /></label>
        </div>}
        <label className="check"><input type="radio" checked={!!r.into} onChange={() => set({ into: powersOf(w).find((p) => p.id !== r.from)?.id ?? null })} data-testid="plan-into-old" /> They join a power that exists</label>
        {r.into && <Powers value={r.into} onChange={(id) => set({ into: id })} except={r.from} testId="plan-into" />}
      </>}

      {r.kind === 'merge' && <>
        <label>This power<Powers value={r.a || null} onChange={(id) => set({ a: id ?? '' })} testId="plan-a" /></label>
        <label>And this one<Powers value={r.b || null} onChange={(id) => set({ b: id ?? '' })} except={r.a} testId="plan-b" /></label>
        <h4>They become</h4>
        <label className="check"><input type="radio" checked={r.into === 'a'} onChange={() => set({ into: 'a' })} data-testid="plan-merge-a" /> {w.get('entity', r.a)?.name ?? 'The first'}</label>
        <label className="check"><input type="radio" checked={r.into === 'b'} onChange={() => set({ into: 'b' })} data-testid="plan-merge-b" /> {w.get('entity', r.b)?.name ?? 'The second'}</label>
        <label className="check"><input type="radio" checked={r.into === 'new'} onChange={() => set({ into: 'new' })} data-testid="plan-merge-new" /> A new power</label>
        {r.into === 'new' && <div className="two">
          <label>Its name<TextField value={r.name} allowEmpty placeholder="Name" onCommit={(name) => set({ name })} testId="plan-name" /></label>
          <label>Colour<input type="color" value={r.color} onChange={(e) => set({ color: e.target.value })} data-testid="plan-colour" /></label>
        </div>}
      </>}

      {r.kind === 'reach' && <>
        <label>Power<Powers value={r.power || null} onChange={(id) => set({ power: id ?? '' })} testId="plan-power" /></label>
        {r.reach !== null && <Amount label="Its reach from this date" title="How far its control extends round each star it holds. No star changes hands: the border swells or shrinks." value={r.reach} min={LIMITS.reach[0]} max={LIMITS.reach[1]} sliderMax={15} step={0.1} unit="ly" onChange={(v) => set({ reach: v })} testId="plan-reach" />}
        <label className="check"><input type="checkbox" checked={r.reach === null} onChange={(e) => set({ reach: e.target.checked ? null : store.borderSettings.powers[r.power]?.reach ?? store.borderSettings.defaults.reach })} data-testid="plan-reach-back" /> Reset to the reach set with the sliders</label>
      </>}

      {plan.problem
        ? <div className="stat warn" data-testid="plan-problem">{plan.problem}</div>
        : <div className="stat column" data-testid="plan-summary">
          <b>{plan.name}</b>
          <span>{n ? `${n} ${n === 1 ? 'star changes' : 'stars change'} hands` : 'No star changes hands'}{plan.end ? `, from ${fmt(plan.start)} to ${fmt(plan.end)}` : ` on ${fmt(plan.start)}`}.</span>
          <span className="muted">The map shows it now. Nothing is written until you accept.</span>
        </div>}
      <div className="buttons">
        <button disabled={!!plan.problem} onClick={() => (s.timePlaying ? s.stopPlay() : s.playPreview())} data-testid="plan-play">{s.timePlaying ? '■ Stop' : '▶ Play it'}</button>
        <button className="primary" disabled={!!plan.problem} onClick={() => s.acceptGen()} data-testid="plan-accept">{g.replaces ? 'Write it again' : 'Accept'} <span className="kbd">Enter</span></button>
        <button onClick={() => s.cancelGen()} data-testid="plan-cancel">Cancel <span className="kbd">Esc</span></button>
      </div>
      <p className="muted small-note">Accepting writes one event on the timeline. Afterwards every star's date can still be changed in that event, and the tool can be run again from it.</p>
    </div>
  );
}

/** A length of story time, entered in years or in days (kept in days). */
function Duration({ days, onCommit, testId }: { days: number; onCommit: (days: number) => void; testId: string }) {
  const [unit, setUnit] = useState<'years' | 'days'>(days >= 300 || days === 0 ? 'years' : 'days');
  useEffect(() => { if (days >= 300) setUnit('years'); }, [days]);
  const per = unit === 'years' ? 365.25 : 1;
  return (
    <span className="duration">
      <NumberField value={Number((days / per).toFixed(unit === 'years' ? 2 : 0))} min={0} step={unit === 'years' ? 0.5 : 1} onCommit={(v) => onCommit(Math.round(v * per * 100) / 100)} testId={testId} />
      <select value={unit} onChange={(e) => setUnit(e.target.value as 'years' | 'days')} data-testid={`${testId}-unit`}><option value="years">{days > 0 && Math.abs(days / 365.25 - 1) < 0.005 ? 'year' : 'years'}</option><option value="days">{days === 1 ? 'day' : 'days'}</option></select>
    </span>
  );
}

/** How changes of border look on this map, unless an event says otherwise. */
export function MapChangeLook() {
  const s = useStore();
  const c = s.borderSettings.change;
  const set = (change: Partial<ChangeLook>) => s.execute((w) => cmd.setMapBorders(w, s.layerId, { change }));
  return (
    <div data-testid="map-change-look">
      <label title="How the border gets from its old shape to its new one">Style
        <select value={c.style} onChange={(e) => set({ style: e.target.value as ChangeStyle })} data-testid="map-change-style">{CHANGE_STYLES.map((k) => <option key={k} value={k}>{STYLE_WORDS[k].name}</option>)}</select>
      </label>
      <div className="muted small-note" style={{ marginTop: 2 }}>{STYLE_WORDS[c.style].says}</div>
      {c.style !== 'cut' && <div className="two">
        <label title="How long before its date a change starts to show. It always finishes exactly on its date.">Takes<Duration days={c.days} onCommit={(days) => set({ days })} testId="map-change-days" /></label>
        <label>Pace<select value={c.ease} onChange={(e) => set({ ease: e.target.value as ChangeEase })} data-testid="map-change-ease">{CHANGE_EASES.map((k) => <option key={k} value={k}>{EASE_WORDS[k]}</option>)}</select></label>
      </div>}
    </div>
  );
}

/** One event's own way of showing its border changes, the dates of the stars inside it, and the way back to the tool that wrote it. */
export function EventChanges({ id }: { id: string }) {
  const s = useStore();
  const w = s.world!;
  const e = w.get('event', id);
  if (!e) return null;
  const claims = w.all('effect').filter((f) => f.event_id === id && f.kind === 'claim' && f.layer_id && borderSettings(w.get('layer', f.layer_id)).on);
  if (!claims.length) return null;
  const layerId = claims[0].layer_id!;
  const map = borderSettings(w.get('layer', layerId)).change, own = eventChangeLook(e);
  const style = own.style ?? map.style;
  const set = (patch: Parameters<typeof cmd.setEventChangeLook>[2]) => s.execute((wd) => cmd.setEventChangeLook(wd, id, patch));
  const recipe = parseRecipe(e.fields);
  // Every star that changes hands in this event, with its date.
  const rows: Array<{ star: string; name: string; at: Instant; who: string; layerId: string }> = [];
  const seen = new Set<string>();
  for (const f of claims) {
    const t = effectTime(f, e);
    for (const [stars, slot, value] of parseJSON<Partial<ClaimResolution>>(f.resolution, {}).stars ?? []) {
      if (slot !== 'owner' && !(slot === 'occupier' && value)) continue;
      for (const star of stars) {
        const key = `${star}|${t.day}|${t.ms}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const who = value ? w.get('entity', value)?.name ?? '(deleted)' : 'nobody';
        rows.push({ star, name: w.get('star', star)?.name ?? '(deleted star)', at: t, who: slot === 'occupier' ? `occupied by ${who}` : `to ${who}`, layerId: f.layer_id! });
      }
    }
  }
  rows.sort((a, b) => compare(a.at, b.at) || a.name.localeCompare(b.name));
  const dated = rows.length > 1 && rows.some((r) => compare(r.at, rows[0].at) !== 0);
  return (
    <div data-testid="event-changes">
      <h4>How the border changes</h4>
      <label>Style
        <select value={own.style ?? ''} onChange={(ev) => set({ style: (ev.target.value || null) as ChangeStyle | null })} data-testid="event-change-style">
          <option value="">As the map says ({STYLE_WORDS[map.style].name})</option>
          {CHANGE_STYLES.map((k) => <option key={k} value={k}>{STYLE_WORDS[k].name}</option>)}
        </select>
      </label>
      <div className="muted small-note" style={{ marginTop: 2 }}>{STYLE_WORDS[style].says}</div>
      {style !== 'cut' && <div className="two">
        <label title="How long before its date each change starts to show. It always finishes exactly on its date. Inside a war or a wave, each star's change starts when the one before it is done.">{dated ? 'Each change takes up to' : 'Takes'}
          <Duration days={own.days ?? map.days} onCommit={(days) => set({ days })} testId="event-change-days" />
        </label>
        <label>Pace
          <select value={own.ease ?? ''} onChange={(ev) => set({ ease: (ev.target.value || null) as ChangeEase | null })} data-testid="event-change-ease">
            <option value="">As the map says</option>
            {CHANGE_EASES.map((k) => <option key={k} value={k}>{EASE_WORDS[k]}</option>)}
          </select>
        </label>
      </div>}
      {(own.days !== undefined || own.style !== undefined || own.ease !== undefined) && <button className="link" onClick={() => set({ style: null, days: null, ease: null })} data-testid="event-change-reset" title="Reset: back to how the map plays its changes">↺ Reset</button>}
      {recipe && (
        <div className="buttons"><button onClick={() => { if (!s.rerun(id)) s.toast('The tool that wrote this event cannot be opened again.', 'refusal'); }} title="Open the tool that wrote this event, with the same settings, to change them and write the event again" data-testid="event-rerun">Run the tool again…</button></div>
      )}
      {dated && <>
        <h4>When each star changes</h4>
        <div className="star-dates" data-testid="star-dates">
          {rows.slice(0, 300).map((r) => (
            <div key={`${r.star}|${r.at.day}|${r.at.ms}`} className="row plain nowrap" data-testid="star-date-row">
              <span className="grow ellipsis" title={`${r.name} ${r.who}`}><a onClick={() => { const st = s.scene.byId.get(r.star); if (st) s.set({ time: r.at }); }}>{r.name}</a> <span className="muted">{r.who}</span></span>
              <DateField value={r.at} onChange={(t) => t && s.execute((wd) => cmd.moveClaimDate(wd, { eventId: id, layerId: r.layerId, starId: r.star, from: r.at, to: t }))} testId="star-date" />
            </div>
          ))}
          {rows.length > 300 && <div className="muted">…and {rows.length - 300} more.</div>}
        </div>
      </>}
    </div>
  );
}
