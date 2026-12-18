import { useEffect, useRef, useState } from 'react';
import { useStore, store, SERVICE_STOPPED, type PendingEdit } from '../store.ts';
import { Api, type VersionInfo, type BackupInfo } from '../api.ts';
import * as cmd from '../../domain/commands.ts';
import { type Instant, compare, fromStore } from '../../core-time/index.ts';
import { isBaseEvent } from '../../world-model/schema.ts';
import { eventsHere, listedHere } from '../events-here.ts';
import type { TransitionSpec } from '../../temporal-engine/engine.ts';
import { lonLatToVec } from '../../geo-kernel/vec.ts';
import { DateField, fmt } from '../inputs.tsx';
import { loadDatasetRecords, type DatasetRecord } from '../../render-engine/basemap.ts';
import { GroupChecks } from './EventGroups.tsx';
import { FeaturePrompt } from './Features.tsx';
import { TypeDot, TypeSelect } from './EventTypes.tsx';
import { SplitPrompt } from './SplitMerge.tsx';
import { placementMode } from './Characters.tsx';
import { defaultEnd, typeSettings, type Spread } from '../../domain/event-types.ts';
import { PLANET_PRESETS, planetParamsOf, type PlanetParams, type PlanetPreset } from '../../terrain/planet.ts';
import { planetPreview } from '../../terrain/planet-preview.ts';
import { drawsOn } from '../shell/studios.ts';
import { useEscapeCloses, useAnswerKeys } from '../keys.ts';
import { keptKind } from '../drafts.ts';
import { useForm, useField, useInstantField, LeftOff } from './Kept.tsx';
import { plainFailure } from '../messages.ts';
import { HelpNote } from './Help.tsx';

/**
 * A dialog over the app; `side`: at the right, the map left to be seen (what it asks about is drawn on the map, D222).
 * `stay`: a click beside it does nothing (D496: a question about something just drawn, which a reach for the map must
 * not throw away); otherwise a click beside closes it as × does.
 */
export function Modal({ title, children, onClose, wide, side, stay, testId }: { title: string; children: React.ReactNode; onClose: () => void; wide?: boolean; side?: boolean; stay?: boolean; testId?: string }) {
  useEscapeCloses(onClose);
  return (
    <div className={`modal-back${side ? ' side' : ''}`} onPointerDown={(e) => e.target === e.currentTarget && !stay && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-label={title} data-testid={testId}>
        <div className="modal-head"><h2>{title}</h2><button className="close" onClick={onClose} aria-label="Close">×</button></div>
        {children}
      </div>
    </div>
  );
}

export function EditPrompt() {
  const s = useStore();
  const p = s.pending;
  if (!p) return null;
  return p.kind === 'paint' ? <PaintPrompt p={p} /> : p.kind === 'feature' ? <FeaturePrompt p={p} /> : p.kind === 'split' ? <SplitPrompt p={p} /> : <VertexPrompt p={p} />;
}

/**
 * (dialogs-6, D552) A drawing answered with an event: the next strokes can go into it without the question (recording
 * into it, as History's Record does).
 */
function keepDrawingInto(eventId: string) {
  const s = store;
  if (s.recordEventId === eventId) return;
  const name = s.world?.get('event', eventId)?.name ?? 'this event';
  s.toast(`Drawn into “${name}”.`, 'info', { label: 'Keep drawing into it without asking', run: () => store.set({ recordEventId: eventId }) });
}

function PaintPrompt({ p }: { p: Extract<PendingEdit, { kind: 'paint' }> }) {
  const s = useStore();
  const w = s.world!, e = s.engine!;
  const who = p.value ? w.get('entity', p.value)?.name ?? 'someone' : 'nobody';
  // A correction is the most common meaning, so it is chosen; Enter applies. (session-7, D497) But with the date moved
  // on since the last drawing, a new change is meant: that is chosen, with a new event (or the one starting that day).
  const moved = !!s.lastPaintTime && compare(s.lastPaintTime, s.time) !== 0;
  const [choice, setChoice] = useState<'new' | 'correct'>(moved ? 'new' : 'correct');
  // A new change goes into an existing event when there is an obvious one: the event the last drawing
  // went into, the selected event, or an event starting at the date being viewed.
  const [target, setTarget] = useState<string>(() => {
    const ok = (id: string | null | undefined) => { const e = id ? w.get('event', id) : undefined; return !!e && listedHere(e); };
    // (With the date moved on, only an event that lasts over the date viewed: a war's borders drawn year by year.)
    const lasts = (id: string) => { const x = w.get('event', id)!; return x.end_day !== null && compare(fromStore(x.start_day, x.start_ms), s.time) <= 0 && compare(s.time, fromStore(x.end_day, x.end_ms ?? 0)) <= 0; };
    // (D519, session-6) The event drawn into last only for a drawing at its own dates (else 'A new event…', with it
    // next in the list): years later, for another country, it was offered still.
    const atItsDates = (id: string) => { const x = w.get('event', id)!; return compare(fromStore(x.start_day, x.start_ms), s.time) === 0 || lasts(id); };
    if (ok(s.lastPaintEvent) && atItsDates(s.lastPaintEvent!)) return s.lastPaintEvent!;
    if (s.selection?.kind === 'event' && ok(s.selection.id) && (!moved || lasts(s.selection.id))) return s.selection.id;
    const now = w.all('event').find((x) => listedHere(x) && compare(fromStore(x.start_day, x.start_ms), s.time) === 0);
    return now?.id ?? 'new-event';
  });
  const [evName, setEvName] = useState(p.give ? p.give.eventName : p.value ? `${who} gains territory` : 'Territory abandoned');
  // A new event's type, and what follows from it until chosen by hand: its length and how its territory spreads (D75).
  const [evType, setEvType] = useState(p.value ? 'conquest' : 'general');
  const [end, setEnd] = useState<Instant | null>(() => defaultEnd(w, p.value ? 'conquest' : 'general', s.time));
  const [endTyped, setEndTyped] = useState(false);
  const typeOf = (t: string) => (t === 'new-event' ? evType : w.get('event', t)?.type_id ?? 'general');
  const [style, setStyle] = useState<Spread>(() => typeSettings(w.get('event_type', typeOf(target))).spread ?? 'instant');
  const [styleChosen, setStyleChosen] = useState(false);
  const typeChanged = (tgt: string, ty: string) => {
    const id = tgt === 'new-event' ? ty : typeOf(tgt);
    if (!styleChosen) setStyle(typeSettings(w.get('event_type', id)).spread ?? 'instant');
    if (tgt === 'new-event' && !endTyped) setEnd(defaultEnd(w, ty, s.time));
  };
  const events = (() => { const l = eventsHere(), i = l.findIndex((x) => x.id === s.lastPaintEvent); return i > 0 ? [l[i], ...l.slice(0, i), ...l.slice(i + 1)] : l; })();

  let periodTo = 'the end of time';
  let lasts = 'Nothing later changes this area yet, so the change lasts until you record a later one.';
  if (p.sample) {
    const face = w.arrangement(p.spaceId).locate(lonLatToVec(p.sample[0], p.sample[1]));
    const next = e.nextChange(p.spaceId, p.layerId, [face], s.time);
    if (next) {
      periodTo = fmt(next);
      const nextEvent = w.get('event', e.latest(p.spaceId, p.layerId, face, next)?.eventId ?? '');
      lasts = `It lasts until ${fmt(next)}${nextEvent ? `, when “${nextEvent.name}” changes it` : ''}.`;
    }
  }
  const close = () => s.set({ pending: null });
  // (D496) × and Escape put the drawing aside (a note brings it back); a click beside does nothing; Cancel drops it.
  const aside = () => s.putAside();
  const confirm = () => {
    const transition: TransitionSpec | null = style === 'instant' ? null
      : style === 'border' ? { style: 'border', easing: 'smooth' }
      : style === 'advance' ? { style: 'advance', origin: p.origin, easing: 'smooth' }
      : style === 'dissolve' ? { style: 'dissolve', easing: 'smooth' } : { style: 'fade' };
    const base = { spaceId: p.spaceId, layerId: p.layerId, rings: p.rings, value: p.value, snap: p.snap };
    // Land worked out by the Advance and buffer zone tool (D222): given only from the owners it is taken from.
    const g = p.give;
    if (g) {
      const give = { spaceId: p.spaceId, layerId: p.layerId, polygons: g.polygons, value: p.value, onlyFrom: g.onlyFrom, label: g.label };
      // (D496) Refused (a locked country, an event since deleted): the question and the drawing stay, the reason in a message.
      if (choice === 'correct') { if (!s.did((wd, en) => cmd.giveLand(wd, en, { ...give, mode: { kind: 'change', t: s.time } }))) return; }
      else if (target === 'new-event') {
        if (end && compare(end, s.time) < 0) { s.toast('The event cannot end before it starts.', 'refusal'); return; }
        const r = s.execute((wd, en) => cmd.giveLand(wd, en, { ...give, mode: { kind: 'change', t: s.time }, newEvent: { name: evName, start: s.time, end, type_id: evType }, transition: end ? transition : null }));
        if (!r) return;
        if (r.eventId) s.set({ selection: { kind: 'event', id: r.eventId }, lastPaintEvent: r.eventId });
      } else {
        const ev = w.get('event', target);
        if (!ev) { s.toast('That event no longer exists: choose another.', 'refusal'); return; }
        const start = fromStore(ev.start_day, ev.start_ms);
        const at = compare(s.time, start) > 0 ? s.time : null;
        if (!s.did((wd, en) => cmd.giveLand(wd, en, { ...give, mode: { kind: 'new', eventId: target, at }, transition: ev.end_day !== null ? transition : null }))) return;
        s.set({ lastPaintEvent: target });
      }
      s.set({ lastPaintTime: s.time });
      close();
      return;
    }
    if (choice === 'correct') {
      // From the date being viewed on, without an event (earlier dates stay as they are).
      if (!s.did((wd, en) => cmd.paintTerritory(wd, en, { ...base, mode: { kind: 'change', t: s.time } }))) return;
    } else if (target === 'new-event') {
      if (end && compare(end, s.time) < 0) { s.toast('The event cannot end before it starts.', 'refusal'); return; }
      const r = s.execute((wd, en) => cmd.paintWithNewEvent(wd, en, { name: evName, start: s.time, end, type_id: evType }, { ...base, transition: end ? transition : null }));
      if (!r) return;
      s.set({ selection: { kind: 'event', id: r.eventId }, lastPaintEvent: r.eventId });
      keepDrawingInto(r.eventId);
    } else {
      const ev = w.get('event', target);
      if (!ev) { s.toast('That event no longer exists: choose another.', 'refusal'); return; }
      const start = fromStore(ev.start_day, ev.start_ms);
      const at = compare(s.time, start) > 0 ? s.time : null;
      if (!s.did((wd, en) => cmd.paintTerritory(wd, en, { ...base, mode: { kind: 'new', eventId: target, at }, transition: ev.end_day !== null ? transition : null }))) return;
      s.set({ lastPaintEvent: target });
      keepDrawingInto(target);
    }
    // A border-pen draft is done once it has been applied (and only then: a refused Apply keeps it, D496).
    if (p.draftId && !s.offline) s.discardDraft(p.draftId);
    s.set({ lastPaintTime: s.time });
    close();
  };
  // Enter or Space applies, Escape puts the drawing aside (the app's shared keys, D497).
  useAnswerKeys(confirm, aside);
  // (session-8, D497) A new event offered: the cursor is in its name with the suggested name selected, so typing
  // replaces it and Enter applies. (Before, the name had to be clicked and cleared first.)
  const nameBox = useRef<HTMLInputElement>(null);
  const naming = choice === 'new' && target === 'new-event';
  useEffect(() => { if (naming) { nameBox.current?.focus(); nameBox.current?.select(); } }, [naming]);
  return (
    <Modal title={p.give ? 'What does this change mean?' : 'What does this drawing mean?'} onClose={aside} side={!!p.give} stay testId="paint-prompt">
      {p.give
        ? <p className="muted" data-testid="reach-what">{p.give.what} Looking at <b>{fmt(s.time, 'minute')}</b>.</p>
        : <p className="muted">You drew an area for <b>{who}</b> while looking at <b>{fmt(s.time)}</b>.</p>}
      <div className={`choice ${choice === 'new' ? 'on' : ''}`} onClick={() => setChoice('new')} data-testid="choice-new">
        <b>A new change from {fmt(s.time)}</b>
        <div className="muted">History before this date stays as it is.</div>
        {choice === 'new' && (
          <div className="choice-body" onClick={(ev) => ev.stopPropagation()}>
            <label>Event
              <select value={target} onChange={(ev) => { setTarget(ev.target.value); typeChanged(ev.target.value, evType); }} data-testid="event-target">
                <option value="new-event">A new event…</option>
                {(() => {
                  // (D522, scale-31) With many events, those around the date viewed come first; then all in date order.
                  const opt = (x: (typeof events)[number]) => <option key={x.id} value={x.id}>{fmt(fromStore(x.start_day, x.start_ms))} · {x.name}</option>;
                  if (events.length <= 12) return events.map(opt);
                  const head = events[0].id === s.lastPaintEvent ? [events[0]] : [];
                  const near = events.filter((x) => !head.includes(x)).map((x) => ({ x, d: Math.abs(x.start_day - s.time.day) })).sort((a, b) => a.d - b.d).slice(0, 8).map((o) => o.x).sort((a, b) => a.start_day - b.start_day);
                  const rest = events.filter((x) => !head.includes(x) && !near.includes(x));
                  return <>{head.map(opt)}<optgroup label="Around the date viewed">{near.map(opt)}</optgroup><optgroup label="All the others">{rest.map(opt)}</optgroup></>;
                })()}
              </select>
            </label>
            {target !== 'new-event' && (() => {
              const ev = w.get('event', target);
              if (!ev) return null;
              const later = compare(s.time, fromStore(ev.start_day, ev.start_ms)) > 0;
              return <div className="muted small-note" data-testid="same-event-note">{later
                ? `This adds a change on ${fmt(s.time)} to “${ev.name}”, begun in ${fmt(fromStore(ev.start_day, ev.start_ms), 'year')}; in shots its name shows again then.`
                : `Added to “${ev.name}” at its start.`}</div>;
            })()}
            {target === 'new-event' && <>
              <label>Event name<input ref={nameBox} value={evName} onChange={(ev) => setEvName(ev.target.value)} data-testid="new-event-name" /></label>
              <label>Type<span className="row-inline"><TypeDot typeId={evType} /><TypeSelect value={evType} onChange={(t) => { setEvType(t); typeChanged('new-event', t); }} testId="new-event-type" /></span></label>
              <label>Ends (optional, for animated changes)<DateField value={end} allowEmpty placeholder="no end (one day)" suggest={s.time} onChange={(t) => { setEnd(t); setEndTyped(true); }} testId="new-event-end" /></label>
            </>}
            {(target !== 'new-event' ? w.get('event', target)?.end_day !== null : !!end) && (
              <label>How it spreads
                <select value={style} onChange={(ev) => { setStyle(ev.target.value as typeof style); setStyleChosen(true); }} data-testid="spread-style">
                  <option value="instant">At once</option>
                  <option value="border">Advancing front, through the land from the country's existing border</option>
                  <option value="advance">Expansion, from where you started drawing</option>
                  <option value="dissolve">Dissolve, changing hands in patches</option>
                  <option value="fade">Fade over the event's duration</option>
                </select>
              </label>
            )}
          </div>
        )}
      </div>
      <div className={`choice ${choice === 'correct' ? 'on' : ''}`} onClick={() => setChoice('correct')} data-testid="choice-correct">
        <b>Correct this period ({fmt(s.time)} – {periodTo})</b>
        <div className="muted" data-testid="correct-explained">Changes the map from {fmt(s.time)} on, without making an event; earlier dates stay as they are.</div>
      </div>
      {/* (dialogs-114, D556) What both choices share, said once under them. */}
      <p className="muted small-note" data-testid="new-change-lasts">{lasts}</p>
      <HelpNote id="border-points-note" times={1}><div className="muted small-note">Correcting a border's shape for all time is done by dragging its points with the Border points tool.</div></HelpNote>
      <div className="modal-actions"><button onClick={close} data-testid="cancel-edit">Cancel</button><button className="primary" onClick={confirm} data-testid="confirm-edit">Apply <span className="key">Enter</span> <span className="key">Space</span></button></div>
    </Modal>
  );
}

/**
 * A border point moved, as `choice` says: for all time, or from the date viewed (D77). False when refused (the reason
 * said in a message).
 */
export function moveVertexAs(p: Extract<PendingEdit, { kind: 'vertex' }>, choice: 'all' | 'dated'): boolean {
  const s = store;
  if (choice === 'all') {
    if (p.blocked) { s.toast(p.blocked, 'refusal'); return false; }
    // (D496) Refused (a locked country beside it): the question and the moved point stay.
    return !!s.did((w, en) => cmd.moveVertex(w, { spaceId: p.spaceId, vertexId: p.vertexId, to: p.to, snap: 1e-9, guard: p.layerId ? { engine: en, layerId: p.layerId, t: s.time } : undefined }));
  }
  if (!p.layerId) { s.toast('This map has no layer for countries.', 'refusal'); return false; }
  const r = s.execute((w, e) => cmd.moveBorderFrom(w, e, { spaceId: p.spaceId, layerId: p.layerId!, vertexId: p.vertexId, to: p.to, t: s.time, mode: placementMode(), snap: 1e-9 }));
  return r !== undefined;
}

/**
 * (dialogs-7, D552) A border point dragged is asked about once: the answer holds until another tool is taken (the
 * store forgets it then), and while an event is recorded into the point moves from the date viewed without asking.
 * True when it was moved without the question.
 */
export function vertexAnswered(p: Extract<PendingEdit, { kind: 'vertex' }>): boolean {
  const choice = store.recordEventId && p.layerId ? 'dated' : store.vertexAnswer;
  if (!choice || (choice === 'all' && p.blocked)) return false;
  return moveVertexAs(p, choice);
}

function VertexPrompt({ p }: { p: Extract<PendingEdit, { kind: 'vertex' }> }) {
  const s = useStore();
  const close = () => s.set({ pending: null });
  // From a date when an event is being recorded or when a move for all time is not possible; else for all time (D77).
  const [choice, setChoice] = useState<'all' | 'dated'>(s.recordEventId || p.blocked ? 'dated' : 'all');
  const rec = s.recordEventId ? s.world!.get('event', s.recordEventId) : null;
  const confirm = () => {
    if (!moveVertexAs(p, choice)) return;
    s.set({ vertexAnswer: choice });
    close();
  };
  return (
    <Modal title="Move this border point?" onClose={() => s.putAside()} stay testId="vertex-prompt">
      <div className={`choice ${choice === 'all' ? 'on' : ''} ${p.blocked ? 'disabled' : ''}`} onClick={() => setChoice('all')} data-testid="vertex-choice-all">
        <b>Correct the border's shape for all time</b>
        <div className="muted">{p.blocked ? `Not possible here: ${p.blocked}` : 'Every date where this border exists shows the new position. Nothing else about history changes.'}</div>
      </div>
      <div className={`choice ${choice === 'dated' ? 'on' : ''}`} onClick={() => setChoice('dated')} data-testid="vertex-choice-dated">
        <b>Move it from {fmt(s.time)} on{rec ? `, in “${rec.name}”` : ''}</b>
        <div className="muted">Before then the border runs as it did; from then on through the new place, and the land between changes hands. For a point on a border between two countries.</div>
      </div>
      <p className="muted small-note">Asked once: the next points you drag with this tool are moved the same way.</p>
      <div className="modal-actions">
        <button onClick={close}>Cancel</button>
        <button className="primary" data-testid="confirm-vertex" onClick={confirm}>{choice === 'all' ? 'Correct for all time' : `Move from ${fmt(s.time)}`}</button>
      </div>
    </Modal>
  );
}

/** A seed for a new planet: any whole number from 1 to 999,999. */
export const newSeed = () => 1 + Math.floor(Math.random() * 999_999);

/** The settings of a generated planet (D97), with a picture of it that follows them. */
export function PlanetChooser({ value, onChange, radius }: { value: PlanetParams; onChange: (p: PlanetParams) => void; radius?: React.ReactNode }) {
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const set = (patch: Partial<PlanetParams>) => onChange(planetParamsOf({ ...value, ...patch })!);
  const choose = (preset: PlanetPreset) => onChange(planetParamsOf({ ...PLANET_PRESETS[preset].params, seed: value.seed, preset })!);
  // The picture is made a moment after the settings stop changing (it takes a few tens of milliseconds).
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const c = canvas.current;
      if (!c) return;
      const px = planetPreview(value, c.width);
      c.getContext('2d')!.putImageData(new ImageData(px as unknown as Uint8ClampedArray<ArrayBuffer>, c.width, c.height), 0, 0);
      c.dataset.planet = `${value.preset}:${value.seed}`;
    }, 80);
    return () => window.clearTimeout(timer);
  }, [value.seed, value.preset, value.sea, value.continents, value.mountains, value.roughness, value.ice]);
  const gas = value.preset === 'gas';
  const slider = (key: 'sea' | 'mountains' | 'roughness' | 'ice', label: string, max: number) => (
    <label className="range-row planet-slider">{label}: <b>{Math.round(value[key] * 100)}%</b>
      <input type="range" min={0} max={max * 100} step={1} value={Math.round(value[key] * 100)} onChange={(e) => set({ [key]: Number(e.target.value) / 100 })} data-testid={`planet-${key}`} />
    </label>
  );
  return (
    <div className="planet-chooser" data-testid="planet-chooser">
      {/* (planets-68, D553) The kind of planet first, under its label; then the radius; the picture large, beside the sliders. */}
      <div className="planet-type-label">Kind of planet</div>
      <div className="presets">
        {(Object.keys(PLANET_PRESETS) as PlanetPreset[]).map((p) => (
          <button key={p} className={`small ${value.preset === p ? 'on' : ''}`} title={PLANET_PRESETS[p].about} onClick={() => choose(p)} data-testid={`planet-preset-${p}`}>{PLANET_PRESETS[p].name}</button>
        ))}
      </div>
      {radius}
      <div className="planet-body">
      <canvas ref={canvas} width={480} height={240} className="planet-preview" data-testid="planet-preview" />
      <div className="planet-sliders">
      <div className="planet-seed">
        <label>Seed<input type="number" min={1} value={value.seed} onChange={(e) => Number.isFinite(Number(e.target.value)) && set({ seed: Number(e.target.value) })} data-testid="planet-seed" /></label>
        <button onClick={() => set({ seed: newSeed() })} data-testid="planet-another" title="Another planet with these settings">Another</button>
        <span className="muted">The same seed and settings always make the same planet.</span>
      </div>
      {!gas && <>
        {slider('sea', 'Sea', 0.98)}
        <label className="range-row planet-slider">Continents: <b>{value.continents}</b>
          <input type="range" min={1} max={12} step={1} value={value.continents} onChange={(e) => set({ continents: Number(e.target.value) })} data-testid="planet-continents" />
        </label>
        {slider('mountains', 'Mountains', 2)}
        {slider('ice', 'Ice caps', 1)}
      </>}
      {slider('roughness', gas ? 'Turbulence' : 'Roughness', 1)}
      </div>
      </div>
    </div>
  );
}

export function DataSourcesDialog() {
  const s = useStore();
  const [records, setRecords] = useState<DatasetRecord[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { loadDatasetRecords().then(setRecords, (e: Error) => setError(e.message)); }, []);
  const close = () => s.set({ dialog: null });
  return (
    <Modal title="Data sources" onClose={close} wide>
      <p className="muted">Real-world data that Map Maker ships with. Each export lists the credit lines for the data it shows in its manifest and compositing guide.</p>
      {error && <p className="error">{error}</p>}
      {!records && !error && <p className="muted">Loading…</p>}
      {records?.map((d) => (
        <div key={d.id} className="dataset" data-testid={`dataset-${d.id}`}>
          <h4>{d.name} <span className="muted">{d.version}</span></h4>
          <table className="kv"><tbody>
            <tr><th>Used for</th><td>{d.usedFor}</td></tr>
            <tr><th>Licence</th><td>{d.licence}</td></tr>
            <tr><th>Credit line</th><td>{d.credit}</td></tr>
            <tr><th>Source</th><td>{d.source}</td></tr>
            <tr><th>Retrieved</th><td>{d.retrieved}{d.converted ? ` · ${d.converted}` : ''}</td></tr>
          </tbody></table>
        </div>
      ))}
      <div className="modal-actions"><button onClick={close} data-testid="data-sources-close">Close</button></div>
    </Modal>
  );
}

// (D496) A new event typed and not made: kept for its map; the note after closing opens it again.
keptKind('new-event', {
  text: () => 'Your new event is kept, not made yet',
  back: { label: 'Back to it', run: (target) => { store.openMap(target); store.set({ dialog: 'new-event', keptNote: null }); } },
  drop: 'Throw it away',
  brief: true,
});

export function NewEventDialog() {
  const s = useStore();
  const w = s.world!;
  // (D496) What is typed is kept as it is typed: ×, Escape and a click beside close the window and lose nothing; only
  // Cancel throws it away. The boxes left alone follow the date viewed on the day the window is opened again.
  const form = useForm('new-event', s.spaceId);
  const [name, setName] = useField(form, 'name', '');
  // (D518, timeline-39) The type used last.
  const [type, setType] = useField(form, 'type', w.get('event_type', s.lastEventType) ? s.lastEventType : 'general', (t) => !!w.get('event_type', t));
  const [start, setStart] = useInstantField(form, 'start', () => (s.time.ms % 3_600_000 === 0 ? s.time : { day: s.time.day, ms: 0 })); // (dialogs-155, D556) the playhead stopped mid-day: the day itself
  const [end, setEnd] = useInstantField(form, 'end', null);
  // Until an end is typed in, it follows the type's usual length (D75).
  const [endTyped, setEndTyped] = useField(form, 'endTyped', false);
  const follow = (t: string, st: Instant | null) => { if (!endTyped) setEnd(st ? defaultEnd(w, t, st) : null); };
  const [desc, setDesc] = useField(form, 'desc', '');
  // (Recorded into as it is made where there is drawing; in the Timeline studio it is planned first, D243.)
  const [record, setRecord] = useField(form, 'record', () => drawsOn(s.pageNow()));
  // A new event joins the groups the timeline is showing, so it does not disappear from view.
  // (D505) Opened by a double-click on a group's track: that group is ticked, so the event lands in its track.
  const [aimed] = useState(() => { const g = s.newEventGroup; return g && w.get('event_group', g) ? g : null; });
  const [groupsKept, setGroups] = useField<string[]>(form, 'groups', () => aimed ? [aimed] : (s.eventFilter ?? []).filter((g) => g !== cmd.UNGROUPED));
  useEffect(() => { store.newEventGroup = null; if (aimed && !groupsKept.includes(aimed)) setGroups([...groupsKept, aimed]); }, []);
  const groups = groupsKept.filter((g) => !!w.get('event_group', g));
  const close = () => s.closeKept('new-event', s.spaceId, form.changed);
  const cancel = () => { form.done(); s.set({ dialog: null }); };
  const create = (draw = false) => {
    if (!start) { s.toast('Give the event a start date.', 'refusal'); return; }
    const id = s.execute((wd) => cmd.createEvent(wd, { name, type_id: type, start, end, description: desc, groups }));
    if (!id) return;
    form.done();
    s.lastEventType = type;
    // (D518, journeys-6, journeys-20) Drawing into it is History's: from another page it opens History with the
    // Territory brush in hand, never a drawing tool left on a page that does not show it.
    if ((draw || record) && s.pageNow() !== 'history') { s.set({ dialog: null, time: start }); s.drawInHistory(id); return; }
    s.set({ selection: { kind: 'event', id }, time: start, recordEventId: record ? id : s.recordEventId, tool: record && s.tool === 'select' ? 'lasso' : s.tool, dialog: null });
  };
  return (
    <Modal title="New event" onClose={close} testId="new-event-dialog">
      <LeftOff draft={form} />
      <label>Name<input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Fall of the Northern March" data-testid="event-name" /></label>
      <label>Type<span className="row-inline"><TypeDot typeId={type} /><TypeSelect value={type} onChange={(t) => { setType(t); follow(t, start); }} testId="event-type" /></span></label>
      <label>Starts<DateField value={start} onChange={(t) => { setStart(t); follow(type, t); }} testId="event-start" /></label>
      <label>Ends (optional)<DateField value={end} allowEmpty placeholder="no end (one day)" suggest={start} onChange={(t) => { setEnd(t); setEndTyped(true); }} testId="event-end" /></label>
      {/* (dialogs-32, D553) The groups as one short line that opens the ticks; the description under More. */}
      {w.all('event_group').length > 0 && <details className="more-fold groups-line" data-testid="event-groups-line">
        <summary>In: {groups.length ? groups.map((g) => w.get('event_group', g)?.name).join(', ') : 'no group'} ▾</summary>
        <GroupChecks value={groups} onChange={setGroups} />
      </details>}
      <details className="more-fold" open={!!desc} data-testid="event-more">
        <summary>More</summary>
        <label>Description<textarea rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} data-testid="event-desc" /></label>
      </details>
      {/* (D523, timeline-98) Nothing is drawn on the Timeline page: "Create and draw in History ↗" does it there. */}
      {s.pageNow() !== 'timeline' && <label className="check"><input type="checkbox" checked={record} onChange={(e) => setRecord(e.target.checked)} /> Record what I draw next into this event{record && s.tool === 'select' && s.pageNow() === 'history' ? <span className="muted"> (the Territory brush is taken up)</span> : null}</label>}
      <div className="modal-actions"><button onClick={cancel} data-testid="event-cancel">Cancel</button>
        {s.pageNow() === 'timeline' && <button onClick={() => create(true)} title="Make the event, then draw its changes in History (its Territory brush in hand)" data-testid="event-create-draw">Create and draw in History ↗</button>}
        <button className="primary" onClick={() => create()} data-testid="event-create">Create event</button></div>
    </Modal>
  );
}

/**
 * Versions and backups: of the project open, or (D498, continuity-14: from a project's ⋯ menu in the Projects window) of
 * another one, which is not opened for it: its versions and backups are read, made and restored where it is kept.
 */
/** (dialogs-73, D555) A moment written as the rest of the app writes it: "Today, 10:32", "16 December 2026, 10:47". */
export function stamp(iso: string): string {
  const d = new Date(iso), now = new Date();
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return `Today, ${time}`;
  if (d.toDateString() === new Date(now.getTime() - 86_400_000).toDateString()) return `Yesterday, ${time}`;
  return `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}, ${time}`;
}

export function VersionsDialog({ project, onClose }: { project?: { id: string; name: string }; onClose?: () => void } = {}) {
  const s = useStore();
  const id = project?.id ?? s.projectId;
  const other = !!project && project.id !== s.projectId;
  const [versions, setVersions] = useState<VersionInfo[]>([]);
  const [backups, setBackups] = useState<BackupInfo[]>([]);
  const [label, setLabel] = useState('');
  const close = onClose ?? (() => s.set({ dialog: null }));
  // (D496) What could not be read or written is said, not passed over in silence.
  const [unread, setUnread] = useState<string | null>(null);
  const why = (e: unknown) => (e as Error).message || 'Map Maker\'s service did not answer';
  const refresh = async () => {
    if (!id) return;
    // (Each list by itself: a project whose versions cannot be read may still have its backups.)
    let bad: string | null = null;
    try { setVersions(await Api.versions(id)); } catch (e) { bad = why(e); }
    try { setBackups(await Api.backups(id)); } catch (e) { bad = why(e); }
    setUnread(bad);
  };
  useEffect(() => { void refresh(); }, []);
  const save = async () => {
    try {
      if (!other) await s.flush();
      // (Unnamed: after the last change made before it; the time stands beside it in the list.)
      await Api.createVersion(id!, label.trim() || (!other && s.journal.undoLabel ? `After “${s.journal.undoLabel}”` : 'Version'));
    } catch (e) { s.toast(`The version could not be saved: ${why(e)}`, 'error'); return; }
    setLabel('');
    s.result('Version saved.');
    await refresh();
  };
  const backUp = async () => {
    try { await Api.backupNow(id!); } catch (e) { s.toast(`The backup could not be written: ${why(e)}`, 'error'); return; }
    await refresh();
    s.result('Backup written.');
  };
  const showFolder = async () => {
    try { await Api.showFolder(id!, 'project'); } catch (e) { s.toast(`The project's folder could not be shown: ${why(e)}`, 'error'); }
  };
  const applyRestore = async (what: string, call: () => Promise<{ diffs: Parameters<NonNullable<typeof s.world>['applyDiffs']>[0]; journal: typeof s.journal }>) => {
    // (dialogs-47, D553) No grey browser question. The open project: restored at once, a step Undo takes back (said in
    // the note). A project not open: asked in a note of the app's own, its button restoring it.
    if (other) {
      // (A project that is not open: restored where it is kept; it shows it when it is opened.)
      s.toast(`Restore ${what} in “${project!.name}”? The whole project goes back to that moment, every map in it.`, 'info', { label: 'Restore', run: () => void (async () => {
        try { await call(); s.result(`Restored ${what} in “${project!.name}”.`); } catch (e) { s.toast(`Could not restore ${what}: ${why(e)}`, 'error'); }
        await refresh();
      })() });
      return;
    }
    await s.flush();
    try {
      const r = await call();
      s.world!.applyDiffs(r.diffs);
      s.journal = r.journal;
      s.validateSelection();
      s.result(`Restored ${what}: the whole project, every map in it, is back at that moment.`, { label: 'Undo', run: () => s.undo() });
    } catch (e) {
      s.toast(`Could not restore ${what}: ${(e as Error).message}`, 'error');
      await s.reloadFromDisk();
    }
    s.notify();
    await refresh();
  };
  const restore = (v: VersionInfo) => applyRestore(`“${v.label}”`, () => Api.restoreVersion(id!, v.id));
  // (dialogs-75, D555) A version renamed in place, or removed (asked in a note: its saved copy goes for good).
  const [renaming, setRenaming] = useState<{ id: number; label: string } | null>(null);
  const rename = async () => {
    if (!renaming) return;
    const r = renaming; setRenaming(null);
    if (!r.label.trim()) return;
    try { setVersions(await Api.renameVersion(id!, r.id, r.label.trim())); } catch (e) { s.toast(`The version could not be renamed: ${why(e)}`, 'error'); }
  };
  const remove = (v: VersionInfo) => s.toast(`Delete the version “${v.label}”? Its saved copy goes for good; the project itself does not change.`, 'info', { label: 'Delete', run: () => void (async () => {
    try { setVersions(await Api.deleteVersion(id!, v.id)); s.result(`Deleted the version “${v.label}”.`); } catch (e) { s.toast(`The version could not be deleted: ${why(e)}`, 'error'); }
  })() });
  // (D498, continuity-24) The step is named with the time as written here, by this computer's clock: one backup, one time.
  const restoreBackup = (b: BackupInfo) => { const when = stamp(b.created_at); return applyRestore(`the backup from ${when}`, () => Api.restoreBackup(id!, b.file.split(/[\\/]/).pop()!, when)); };
  return (
    <Modal title={other ? `Versions and backups of “${project!.name}”` : 'Versions and backups'} onClose={close} wide testId="versions">
      <p className="muted">Everything is saved automatically as you work. A version is a named restore point you can return to at any time.</p>
      <div className="row-form">
        <input value={label} placeholder="Version name, e.g. Before rewriting the war" onChange={(e) => setLabel(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
        <button className="primary" onClick={save}>Save version</button>
      </div>
      <h4>Versions</h4>
      <div className="list">{versions.map((v) => <div key={v.id} className="row version-row" data-testid={`version-${v.id}`}>{renaming?.id === v.id
        ? <input autoFocus value={renaming.label} onChange={(e) => setRenaming({ id: v.id, label: e.target.value })} onBlur={rename} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); void rename(); } if (e.key === 'Escape') { e.stopPropagation(); setRenaming(null); } }} data-testid="version-rename-box" />
        : <span onDoubleClick={() => setRenaming({ id: v.id, label: v.label })} title="Double-click to rename">{v.label}</span>}{!v.label.startsWith('Version of ') && <span className="muted"> · {stamp(v.created_at)}</span>}<span className="row-hover-actions"><button className="small link" onClick={() => setRenaming({ id: v.id, label: v.label })} data-testid="version-rename">Rename</button><button className="small link" onClick={() => remove(v)} data-testid="version-delete">Delete</button></span><button className="small" onClick={() => restore(v)}>Restore</button></div>)}{!versions.length && !unread && <div className="muted">No named versions yet.</div>}{unread && <div className="muted" data-testid="versions-unread">The versions could not be read: {unread}</div>}</div>
      <h4>Automatic backups</h4>
      <HelpNote id="backups"><p className="muted">Taken automatically every hour while you work, and when the project is first opened after Map Maker starts (unless one was taken in the last five minutes). The newest 24 are kept, then one a day for 30 days and one a week for a year.</p></HelpNote>
      <div className="list">{backups.map((b) => <div key={b.file} className="row"><span>{stamp(b.created_at)}</span><span className="muted"> · {(b.bytes / 1024).toFixed(0)} KB</span><button className="small" onClick={() => restoreBackup(b)}>Restore</button></div>)}{!backups.length && !unread && <div className="muted">No backups yet.</div>}{unread && <div className="muted">The backups could not be read: {unread}</div>}</div>
      <div className="modal-actions">
        <button onClick={backUp}>Back up now</button>
        <button onClick={showFolder}>Show project folder</button>
        <button onClick={close}>Close</button>
      </div>
    </Modal>
  );
}

export function HealthDialog() {
  const s = useStore();
  const w = s.world!;
  s.engine!.ensure();
  const conflicts = s.engine!.conflicts;
  const close = () => s.set({ dialog: null });
  const goto = (eventId: string) => {
    const ev = w.get('event', eventId);
    // (dialogs-35, D552) The list stays open beside the map, so problems are mended one after another.
    if (ev) s.set({ selection: { kind: 'event', id: eventId }, time: isBaseEvent(eventId) ? s.time : fromStore(ev.start_day, ev.start_ms) });
  };
  // (dialogs-55, D552) Plain words for the stale kind and its two answers.
  const kinds: Record<string, string> = { stale: 'Earlier history changed under it', simultaneous: 'Same place, same moment', overlap: 'Overlapping changes', broken: 'Broken reference' };
  // (dialogs-36) Upkeep only when there is something to tidy.
  const tidy = (() => { try { return w.arrangement(s.spaceId).hasUnreferenced(w.referencedFaces(s.spaceId)); } catch { return false; } })();
  return (
    <Modal title="History health" onClose={close} wide side testId="health-dialog">
      <HelpNote id="health"><p className="muted">Problems in the history are listed here and never fixed silently. You decide what happens.</p></HelpNote>
      {conflicts.length === 0 && <div className="ok-box">No problems found. History is consistent.</div>}
      {conflicts.some((c) => c.kind === 'broken' && /no longer exists/.test(c.message)) && (
        <div className="conflict broken">
          <div><b>Countries or characters that were deleted are still in history.</b></div>
          <div className="muted">Their land is shown as nobody's. Removing them gives it back to whoever held it before.</div>
          <div className="buttons"><button onClick={() => {
            // (D498, feedback-40) What went is said, with Undo in reach: before, the box just disappeared.
            const n = s.execute((wd) => cmd.purgeDeletedOwners(wd));
            if (n !== undefined) s.result(n ? `Taken out of history: ${n === 1 ? 'one change' : `${n} changes`} that named deleted countries or characters. Their land is back with whoever held it before.` : 'Nothing of them was left in history.', n ? { label: 'Undo', run: () => s.undo() } : undefined);
          }} data-testid="purge-deleted">Remove them from history</button></div>
        </div>
      )}
      {conflicts.map((c, i) => (
        <div key={i} className={`conflict ${c.kind}`} data-testid={`conflict-${c.kind}`}>
          <div><b>{kinds[c.kind]}</b> · {w.get('event', c.eventId)?.name ?? 'unknown event'}</div>
          <div className="muted">{c.message}</div>
          <div className="buttons">
            {c.kind === 'stale' && <>
              <button onClick={() => s.execute((wd, en) => cmd.keepAsStored(wd, en, c.effectId))} data-testid="keep-stored" title="Keep the land as this change gave it when it was drawn">Keep the land as drawn</button>
              <button onClick={() => s.execute((wd, en) => cmd.reapplyIntent(wd, en, c.effectId))} data-testid="reapply" title="Work the change out again from the history as it is now, as it was meant">Draw it again on today's history</button>
            </>}
            <button onClick={() => goto(c.eventId)}>Show event</button>
            {c.otherEventId && <button onClick={() => goto(c.otherEventId!)}>Show other event</button>}
          </div>
        </div>
      ))}
      {tidy && <><h3>Upkeep</h3>
      <div className="conflict upkeep" data-testid="tidy-section">
        <div><b>Tidy unused borders</b>{(() => { const space = w.get('map_space', s.spaceId); return space ? <> · {space.name}</> : null; })()}</div>
        <HelpNote id="health-parcels"><div className="muted">Every border ever drawn stays in the map's parcels, also when the change that drew it was deleted or drawn over. Those that no change tells apart on either side are taken away, so the map stays quick on long projects. History stays exactly as it is, in every branch and every version of an event; undo brings them back.</div></HelpNote>
        <div className="buttons"><button onClick={() => {
          const r = s.execute((wd) => cmd.tidyParcels(wd, s.spaceId));
          if (r) s.result(r.borders ? `Took away ${r.borders} unused border section${r.borders === 1 ? '' : 's'}: ${r.parcels} parcel${r.parcels === 1 ? '' : 's'} made whole again. History is unchanged.` : 'Nothing to tidy: every border is one some change tells apart.');
        }} data-testid="tidy-parcels">Tidy this map</button></div>
      </div></>}
      <div className="modal-actions"><button onClick={close}>Close</button></div>
    </Modal>
  );
}

/** Shown when a change could not be saved. Editing stays paused until the project is reloaded from disk. */
export function OfflineNotice() {
  const s = useStore();
  const [trying, setTrying] = useState<'again' | 'reload' | null>(null);
  if (!s.offline) return null;
  // (D496) Found stopped while nothing waited to be saved: nothing is lost.
  const idle = s.offline === SERVICE_STOPPED;
  // (D499, feedback-35) Put aside to look first: a line at the top says saving is paused, with the way back here.
  if (s.offlineLooking) return (
    <div className="not-saving-bar" role="alert" data-testid="not-saving-bar">
      <span>Not saving: editing is paused.</span>
      <button className="small" onClick={() => s.set({ offlineLooking: false })} data-testid="not-saving-reload">Reload…</button>
    </div>
  );
  const again = async () => {
    setTrying('again');
    const n = s.unsaved.length;
    const ok = await s.retrySaving();
    setTrying(null);
    if (ok) s.result(n ? `Saved: ${n === 1 ? 'the change that waited' : `the ${n} changes that waited`}. Nothing was lost.` : 'Map Maker’s service answers again: nothing was lost.');
  };
  const reload = async () => {
    setTrying('reload');
    const lost = s.unsaved.length;
    const ok = await s.reloadFromDisk();
    setTrying(null);
    if (ok && !lost) s.result('Reconnected. The project was reloaded from disk.');
  };
  // (feedback-11) The cause in plain words; the computer's own words in a small Details line.
  const cause = plainFailure(s.offline);
  // (feedback-4, continuity-3) What can stop saving where the user is: the installed app has no black window.
  const why = s.appDesktop
    ? (idle ? 'It was noticed before a change was lost: what you did up to now is saved. Try again in a moment; if it still does not answer, close Map Maker and open it again.'
      : 'What can stop saving: a full disk, the project’s folder moved, renamed or on a drive that went away, or another program holding its files. Mend that and Try again: the changes waiting are sent once more. Or reload the project: it is read again from the disk, and the changes listed here are lost.')
    : (idle ? 'It was noticed before a change was lost: what you did up to now is saved. This usually means the black Map Maker window was closed. Start Map Maker again (double-click “Start Map Maker”), then click Try again.'
      : 'This usually means the black Map Maker window was closed, or the disk is full. Start Map Maker again (double-click “Start Map Maker”), then Try again: the changes waiting are sent once more. Or reload the project: it is read again from the disk, and the changes listed here are lost.');
  const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return (
    <div className="modal-back blocking">
      <div className="modal" role="alertdialog" aria-label="Changes are not being saved" data-testid="offline-notice">
        <div className="modal-head"><h2>{idle ? 'Map Maker’s service has stopped' : 'Changes are not being saved'}</h2></div>
        {s.offlineTried && <p className="offline-still" data-testid="offline-still">Still cannot save · tried at {clock(s.offlineTried)}</p>}
        <p data-testid="offline-cause">{cause.text}</p>
        {cause.details && <p className="toast-details" data-testid="offline-details">Details: {cause.details}</p>}
        {s.unsaved.length > 0 && <div className="offline-unsaved" data-testid="offline-unsaved">
          <span className="muted">Not saved yet:</span>
          <ul>{s.unsaved.map((u, i) => <li key={i}>{u.label}</li>)}</ul>
        </div>}
        <p className="muted" data-testid={idle ? 'offline-idle' : 'offline-why'}>{why}</p>
        <div className="modal-actions">
          {!idle && <button onClick={() => s.set({ offlineLooking: true })} disabled={!!trying} title="Close this and look: editing stays paused, so text just typed can be copied before the project is reloaded" data-testid="offline-look">Look first</button>}
          {!idle && <button onClick={reload} disabled={!!trying} title="Read the project again from the disk: the changes not saved are lost" data-testid="reconnect">{trying === 'reload' ? 'Reloading…' : 'Reload the project'}</button>}
          <button className="primary" disabled={!!trying} onClick={again} title="Send the changes waiting once more; if they go through, nothing is lost" data-testid="offline-again">{trying === 'again' ? 'Trying…' : 'Try again'}</button>
        </div>
      </div>
    </div>
  );
}

export { store };

/** The app's own "type a name" dialog (store.askText). */
export function AskDialog() {
  const s = useStore();
  const a = s.ask;
  const [v, setV] = useState(a?.value ?? '');
  // (The words it opens with set as it opens, in the same drawing: not a moment later, with the field empty until then.)
  const [asked, setAsked] = useState(a);
  if (asked !== a) { setAsked(a); setV(a?.value ?? ''); }
  if (!a) return null;
  const done = (value: string | null) => { s.set({ ask: null }); a.resolve(value); };
  return (
    <Modal title={a.title} onClose={() => done(null)}>
      <label>{a.label}<input autoFocus value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && v.trim()) done(v.trim()); if (e.key === 'Escape') done(null); }} data-testid="ask-input" /></label>
      <div className="modal-actions"><button onClick={() => done(null)}>Cancel</button><button className="primary" disabled={!v.trim()} onClick={() => done(v.trim())} data-testid="ask-ok">{a.ok}</button></div>
    </Modal>
  );
}
