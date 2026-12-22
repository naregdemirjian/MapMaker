// The Looks studio's stage (S7, D249), as drawn: over the map, the thing designed, drawn alone or on the map, and
// framed far, middle or near (at the date viewed, from its outline then). Alone, the other countries are muted: their
// colours, looks, fills and names left out (stage.ts), so that what is designed stands out as it will look.
// (D533) The bar names whatever is chosen, holds the date viewed with a slider and steps, and shows Alone and the
// framings only when something is chosen they work on; every kind of thing can be framed (looks-stage.ts).
import { manyChosen } from '../look-edit.ts';
import { kindsOf, manyWords } from '../look-carry.ts';
import { useEffect, useRef } from 'react';
import { useStore, store } from '../store.ts';
import { keyWords } from '../keys.ts';
import { DateField, fmt } from '../inputs.tsx';
import { stepChange } from './Timeline.tsx';
import { fromApproxYear, fromStore, toApproxYear } from '../../core-time/index.ts';
import { frameThing as frameAny, frameProject, framable, noteDesigned } from '../looks-stage.ts';
import type { Framing } from '../stage.ts';
import { changeSubject, eventPlayed, eventsChosen, setStage, stageSettings, stepPlayed, type ChangeSubject } from '../change-stage.ts';
import { BACKGROUNDS, PALE_LAND } from '../stage-grounds.ts';
import { SAMPLES } from '../look-samples.ts';
import { lookNamed } from '../../domain/looks-store.ts';
import { wornWords, type LookedKind, type PartLook } from '../../domain/part-looks.ts';
import { lookInHand, lookOpen, putDown } from '../look-hand.ts';
import { LookPicture } from './LookPicture.tsx';
import { Icon } from './Icon.tsx';
import { useSides } from '../plan/turn.ts';
import { setStrikeStage, stepStrike, strikeGround, strikePlayed, strikeSettings, strikeShown, strikeSubject, strikesChosen, wornStrikes, type StrikeSubject } from '../strike-stage.ts';
import { SAMPLE_YIELDS, STRIKE_SAMPLES } from '../strike-samples.ts';
import { isStrikeLook, strikeOf } from '../../domain/strike-look-commands.ts';
import { disasterThings, strikeCount } from '../../domain/disaster-things.ts';
import { StrikePicture } from '../panels/look/StrikeParts.tsx';

/** The thing designed framed in the map (D249): its outline at the date viewed, taking `FILL[which]` of the view. */
export function frameThing(which: Framing): boolean { return frameAny(which); }

/** Whether the last press was on the map itself (a thing chosen there is in view already: it is not framed again). */
let pressedOnMap = 0;
if (typeof window !== 'undefined') window.addEventListener('pointerdown', (e) => { pressedOnMap = (e.target as Element | null)?.closest?.('[data-testid="map-canvas"]') ? performance.now() : 0; }, true);

/** The name of what is chosen, of any kind (looks-21). */
function chosenName(s: ReturnType<typeof useStore>): string | null {
  const w = s.world!, sel = s.selection;
  const many = manyChosen(w);
  if (many) return manyWords(kindsOf(w, many));
  const evs = s.multi?.kind === 'event' ? eventsChosen(s) : [];
  if (evs.length > 1) return `${evs.length} events, shown: ${w.get('event', evs[0])?.name}`;
  if (sel?.kind === 'entity') return w.get('entity', sel.id)?.name ?? null;
  if (sel?.kind === 'group') return w.get('entity_group', sel.id)?.name ?? null;
  if (sel?.kind === 'layer') { const l = w.get('layer', sel.id); return l ? `Layer: ${l.name}` : null; }
  if (sel?.kind === 'feature') { const f = w.get('feature', sel.id); return f ? f.name || 'Unnamed' : null; }
  if (sel?.kind === 'event') { const e = w.get('event', sel.id); return e ? `Event: ${e.name}` : null; }
  if (sel?.kind === 'disaster') { const n = strikeCount(strikesChosen(sel.id)), th = strikeOf(w, sel.id); return !th ? disasterThings(w).get(sel.id)?.name ?? null : n > 1 && !(th.set && strikesChosen(sel.id).length === 1) ? `${n.toLocaleString('en')} strikes, shown: ${th.name}` : th.name; }
  return null;
}

/** (looks-1) The date viewed on the Looks page: the steps to the changes before and after, the date, and a slider. */
function StageDate({ step = stepChange, what = 'change' }: { step?: (dir: 1 | -1) => void; what?: string }) {
  const s = useStore();
  const span = s.historyYears() ?? s.timeline;
  const pad = Math.max(1, (span.end - span.start) * 0.05);
  const lo = Math.floor(span.start - pad), hi = Math.ceil(span.end + pad);
  const year = Number.isFinite(s.time.day) ? toApproxYear(s.time) : lo;
  return (
    <span className="stage-date" data-testid="stage-date">
      <button className="small icon-only" onClick={() => step(-1)} title={`To the ${what} before`} data-testid="stage-date-back"><Icon name="back" /></button>
      <DateField value={s.time} onChange={(t) => t && s.setTime(t)} testId="stage-date-field" />
      <button className="small icon-only" onClick={() => step(1)} title={`To the next ${what}`} data-testid="stage-date-on"><Icon name="play" /></button>
      <input type="range" min={lo} max={hi} step={Math.max(0.01, (hi - lo) / 600)} value={Math.min(hi, Math.max(lo, year))}
        onChange={(e) => s.setTime(fromApproxYear(Number(e.target.value)), true)} onPointerUp={() => s.notify()}
        title="Drag through the history" aria-label="The date viewed" data-testid="stage-date-slider" />
    </span>
  );
}

/** (D7003) The bar while border changes are designed: alone on the stage, with its example and background, or on the map. */
function ChangeBar({ sub, name }: { sub: ChangeSubject; name: string }) {
  const s = useStore(), { event } = sub, played = event ? null : s.world!.get('event', eventPlayed(s) ?? ''), alone = !s.changeOnMap, set = stageSettings;
  const colour = (i: 0 | 1, words: string) => <input type="color" value={set.colours[i]} onChange={(e) => setStage({ colours: i ? [set.colours[0], e.target.value] : [e.target.value, set.colours[1]] })} title={words} aria-label={words} data-testid={`stage-colour-${i + 1}`} />;
  return (
    <div className="stage-bar" data-testid="stage-bar">
      <span className="stage-name" data-testid="stage-name">{name}</span>
      <span className="seg" role="group" aria-label="How it is shown">
        <button className={`small ${alone ? 'on' : ''}`} onClick={() => s.set({ changeOnMap: false })} aria-pressed={alone} title={keyWords('The change alone, on a plain background (A)')} data-testid="stage-alone">Alone</button>
        <button className={`small ${!alone ? 'on' : ''}`} onClick={() => s.set({ changeOnMap: true })} aria-pressed={!alone} title={keyWords('On the map (A, Esc)')} data-testid="stage-on-map">On the map</button>
      </span>
      {alone && <>
        {!event && <>
          <select value={set.sample} onChange={(e) => setStage({ sample: e.target.value as typeof set.sample })} aria-label="The example" title="The example" data-testid="stage-sample">{SAMPLES.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
          <span className="stage-colours">{colour(0, 'The colour of the one who takes')}{colour(1, 'The colour of the one who loses')}</span>
        </>}
        <span className="stage-grounds" role="group" aria-label="Background"><span className="muted">Background</span>
          {BACKGROUNDS.map((b) => <button key={b.id} className={`stage-ground ${set.background === b.id ? 'on' : ''}`} aria-pressed={set.background === b.id} style={{ background: b.id === 'map' ? `linear-gradient(135deg, ${b.color} 50%, ${PALE_LAND} 50%)` : b.color }} onClick={() => setStage({ background: b.id })} title={b.name} aria-label={b.name} data-testid={`stage-ground-${b.id}`} />)}
        </span>
      </>}
      {!alone && <>{event ? <><StageDate /><Frames /></> : <StageDate step={stepPlayed} what="change of borders" />}
        {/* (D7004) With nothing chosen, a real change plays: which. */}
        {!event && <span className="stage-plays" title={played?.name} data-testid="stage-plays">{played ? <>{played.name} <span className="muted">{fmt(fromStore(played.start_day, played.start_ms), played.precision === 'year' ? 'year' : 'day')}</span></> : <span className="muted">Nothing here changes a border yet.</span>}</span>}
      </>}
    </div>
  );
}

/** (D7007) The bar while nuclear strikes are designed: alone on the stage, with its example, size and background, or on the map. */
function StrikeBar({ sub, name }: { sub: StrikeSubject; name: string }) {
  const s = useStore(), w = s.world!, alone = !s.changeOnMap, set = strikeSettings, at = strikeShown(w, sub).look.appearance, ground = strikeGround(at), played = alone || sub.strike ? null : strikeOf(w, strikePlayed(s) ?? '');
  return (
    <div className="stage-bar" data-testid="stage-bar">
      <span className="stage-name" data-testid="stage-name">{name}</span>
      <span className="seg" role="group" aria-label="How it is shown">
        <button className={`small ${alone ? 'on' : ''}`} onClick={() => s.set({ changeOnMap: false })} aria-pressed={alone} title={keyWords('The strike alone, on a plain background (A)')} data-testid="stage-alone">Alone</button>
        <button className={`small ${!alone ? 'on' : ''}`} onClick={() => s.set({ changeOnMap: true })} aria-pressed={!alone} title={keyWords('On the map (A, Esc)')} data-testid="stage-on-map">On the map</button>
      </span>
      {alone && <>
        {!sub.strike && <>
          <select value={set.sample} onChange={(e) => setStrikeStage({ sample: e.target.value as typeof set.sample })} aria-label="The example" title="The example" data-testid="stage-sample">{STRIKE_SAMPLES.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
          <select value={set.kt} onChange={(e) => setStrikeStage({ kt: Number(e.target.value) })} aria-label="Its yield" title="Its yield" data-testid="stage-yield">{SAMPLE_YIELDS.map(([kt, words]) => <option key={kt} value={kt}>{words}</option>)}</select>
        </>}
        <span className="seg" role="group" aria-label="How large">
          <button className={`small ${set.large ? 'on' : ''}`} onClick={() => setStrikeStage({ large: true })} aria-pressed={set.large} title="So large that every part of it is seen" data-testid="stage-large">Large</button>
          <button className={`small ${!set.large ? 'on' : ''}`} onClick={() => setStrikeStage({ large: false })} aria-pressed={!set.large} title="As large as on the map, as it is zoomed now" data-testid="stage-map-size">As on the map</button>
        </span>
        <span className="stage-grounds" role="group" aria-label="Background"><span className="muted">Background</span>
          {BACKGROUNDS.map((b) => { const color = b.id === 'map' ? PALE_LAND : b.color; return <button key={b.id} className={`stage-ground ${ground === b.id ? 'on' : ''}`} aria-pressed={ground === b.id} style={{ background: color }} onClick={() => setStrikeStage({ background: { ...set.background, [at]: b.id } })} title={b.name} aria-label={b.name} data-testid={`stage-ground-${b.id}`} />; })}
        </span>
      </>}
      {!alone && (sub.strike ? <><StageDate /><Frames /></> : <><StageDate step={stepStrike} what="strike" />
        <span className="stage-plays" title={played?.name} data-testid="stage-plays">{played?.t ? <>{played.name} <span className="muted">{fmt(played.t, 'day')}</span></> : <span className="muted">No strike on this map yet.</span>}</span></>)}
    </div>
  );
}

/** (looks-113) One-time zooms: plain buttons, not a lasting choice. */
function Frames() {
  return (
    <span className="stage-frames plan-away" role="group" aria-label="Frame it">
      {(['far', 'middle', 'near'] as const).map((f) => (
        <button key={f} className="small" onClick={() => frameAny(f)} title={f === 'far' ? 'Frame it seen from afar, small among the rest' : f === 'middle' ? keyWords('Frame all of it, filling the view (F)') : 'Frame it closer than all of it: its borders and fill up close'} data-testid={`stage-${f}`}>{f === 'far' ? 'Far' : f === 'middle' ? 'Middle' : 'Near'}</button>
      ))}
    </span>
  );
}

export function StageBar() {
  const s = useStore(), plan = useSides().on;
  const w = s.world;
  const sel = s.selection;
  const selKey = sel && 'id' in sel ? `${sel.kind}:${String(sel.id)}` : '';
  // (looks-3) Chosen in the lists or in Parts, it is framed as Middle frames it; chosen on the map, it is in view.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      // (Opened on the project's own land, not on the whole world small, when the map is as it was first shown.)
      if (!sel && s.cameraAtHome()) frameProject();
      return;
    }
    if (!selKey) return;
    noteDesigned(store.selection);
    if (store.designAll) store.set({ designAll: null });
    if (performance.now() - pressedOnMap < 1500) return;
    frameAny('middle', true);
  }, [selKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // (D7003) Border changes left: the next ones open alone again.
  const strike = strikeSubject(s), change = strike ?? changeSubject(s);
  useEffect(() => { if (!change && store.changeOnMap) store.set({ changeOnMap: false }); }, [!change]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!w) return null;
  // (D7006) A look in hand: what a press does, and how many wear it.
  const given = lookInHand(s), page = lookOpen(s);
  if (given) return (
    <div className="stage-bar hand-bar" data-testid="hand-bar">
      <span className="part-pic" aria-hidden="true">{isStrikeLook(given) ? <StrikePicture look={given.value} row /> : <LookPicture kind={given.kind as LookedKind} look={given.value as PartLook} />}</span>
      <b className="stage-name">{given.name}</b><span className="hand-words" title="Shift and a drag: all in a box">Press what is to wear it; press again to take it off.</span>
      <span className="muted" data-testid="hand-count">{isStrikeLook(given) ? wornStrikes(w, given.id) : wornWords(w, given)}</span>
      <button className="small" onClick={() => putDown()} title={keyWords('Put it down (Esc)')} data-testid="hand-done">Done</button>
    </div>
  );
  const name = page?.name ?? chosenName(s);
  // (In Plan the map itself is there, at its date.)
  if (strike && !plan) return <StrikeBar sub={strike} name={strike.strike ? name ?? '' : lookNamed(w, strike.look)?.name ?? 'Nuclear strikes'} />;
  if (change && 'event' in change && !plan) return <ChangeBar sub={change} name={change.event ? name ?? '' : lookNamed(w, change.look)?.name ?? 'Border changes'} />;
  const can = framable(w, sel), alone = can || !!page;
  return (
    <div className="stage-bar" data-testid="stage-bar">
      <span className="stage-name" data-testid="stage-name">{name ?? ''}</span>
      <StageDate />
      {alone && <>
        <span className="seg plan-away" role="group" aria-label="How it is shown">
          <button className={`small ${s.stageAlone ? 'on' : ''}`} onClick={() => s.set({ stageAlone: true })} aria-pressed={s.stageAlone} title={keyWords('It alone: everything else pale and faint, other countries\' looks and names left out (A)')} data-testid="stage-alone">Alone</button>
          <button className={`small ${!s.stageAlone ? 'on' : ''}`} onClick={() => s.set({ stageAlone: false })} aria-pressed={!s.stageAlone} title={keyWords('On the map, with everything else as it is (A)')} data-testid="stage-on-map">On the map</button>
        </span>
        {can && <Frames />}
      </>}
    </div>
  );
}
