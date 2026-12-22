// The parts of a border change's look (D7003): Movement, Front line, Edge, Land behind, for the whole project or for one
// event. On top of each the ten ready-made looks as pictures; under them only the settings of the part that is open, and
// only those that do something in the movement chosen. The stage shows every one as it is dragged.
import { useEffect, useState } from 'react';
import { useStore } from '../../store.ts';
import { TRANSITION_LOOKS, eventScreenSeconds, type ShotTransitions, type TransitionEasing } from '../../../presentation/sequence.ts';
import { fullLook, projectChangeLook, type FullLook } from '../../../presentation/change-look.ts';
import { lookNow } from '../../look-samples.ts';
import { changeLook, changeSeconds, changeSubject, lookedAt, setLook } from '../../change-stage.ts';
import { stageClock } from '../../stage-clock.ts';
import { Check, Line, Num, Percent, Row } from '../../components/LookFields.tsx';
import { ChangePicture } from '../../components/ChangePicture.tsx';
import { TransitionPreview } from '../../components/TransitionLook.tsx';
import { DEFAULT_TRANSITIONS } from '../../../presentation/sequence.ts';

/** The ready-made looks: pointed at, shown on the stage; pressed, given. */
function Cards({ event, on }: { event: string | null; on: string | null }) {
  const s = useStore();
  const [pointed, setPointed] = useState<string | null>(null), named = TRANSITION_LOOKS.find((l) => l.id === (pointed ?? on));
  const look = (id: string | null) => {
    setPointed(id);
    lookedAt.look = id ? { look: id, set: {} } : null; if (id && changeSubject(s) && stageClock.playing) stageClock.restart(); if (s.changeOnMap) s.notifyLive();
  };
  useEffect(() => () => { lookedAt.look = null; }, []);
  return <>
    <div className="lk-ready five lk-changes" data-testid="change-looks">
      {TRANSITION_LOOKS.map((l) => (
        <button key={l.id} type="button" className={`lk-card ${on === l.id ? 'on' : ''}`} aria-pressed={on === l.id} title={`${l.name}: ${l.note}`} aria-label={l.name} onPointerEnter={() => look(l.id)} onPointerLeave={() => look(null)}
          onClick={() => { const { seconds } = projectChangeLook(s.world!)?.set ?? {}; setLook(event, { look: l.id, set: !event && seconds ? { seconds } : {} }); }} data-testid={`change-look-${l.id}`}>
          <span className="lk-pic" aria-hidden="true"><ChangePicture look={l.id} /></span><span className="lk-card-name">{l.name}</span>
        </button>
      ))}
    </div>
    {/* (A narrow panel has the pictures without their names: the one pointed at, or chosen, is named under them.) */}
    <p className="lk-changes-name" aria-hidden="true">{named?.name ?? 'Changed by hand'}</p>
  </>;
}

/** A colour of its own, or the one it follows. */
function Colour({ label, value, follows, first, onChange, testId }: { label: string; value: string | undefined; follows: string; first: string; onChange: (c: string | undefined) => void; testId: string }) {
  return (
    <Line label={label}>
      <select value={value ? 'own' : ''} aria-label={label} onChange={(e) => onChange(e.target.value ? first : undefined)} data-testid={testId}><option value="">{follows}</option><option value="own">Its own</option></select>
      {value && <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={`${label}: its own`} data-testid={`${testId}-pick`} />}
    </Line>
  );
}

const MOVES: Array<[ShotTransitions['style'], string]> = [['border', 'Through the land, from the border'], ['advance', 'Outwards, from the middle'], ['dissolve', 'In patches'], ['fade', 'Fading in, all at once']];
const PACES: Array<[TransitionEasing, string]> = [['smooth', 'Slow at both ends'], ['linear', 'Even'], ['in', 'Slow at the start'], ['out', 'Slow at the end']];

function Settings({ event, part, f, d }: { event: string | null; part: string; f: FullLook; d: FullLook }) {
  const s = useStore(), set = (p: Parameters<typeof changeLook>[1]) => changeLook(event, p);
  if (part === 'move') {
    const own = event ? eventScreenSeconds(s.world!.get('event', event)?.presentation) : null, seconds = own ?? fullLook(projectChangeLook(s.world!)).seconds;
    return <>
      <Row label="How"><select value={f.style} onChange={(e) => set({ style: e.target.value as ShotTransitions['style'] })} data-testid="change-style">{MOVES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></Row>
      <Row label="Pace"><select value={f.easing} onChange={(e) => set({ easing: e.target.value as TransitionEasing })} data-testid="change-easing">{PACES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></Row>
      <Row label="Seconds in a film" title="How long a change takes on screen, where it was recorded without a length of its own"><Num value={seconds} min={0.1} max={event ? 600 : 120} top={6} step={0.1} def={event ? fullLook(projectChangeLook(s.world!)).seconds : DEFAULT_TRANSITIONS.seconds} onCommit={(n) => changeSeconds(event, n)} testId="change-seconds" /></Row>
      {event && own !== null && <div className="lk-foot"><button className="small link" onClick={() => changeSeconds(event, null)} data-testid="change-seconds-clear">As long as the whole project's</button></div>}
      {f.style !== 'fade' && f.style !== 'dissolve' && <Row label="Slowed by mountains" title="And by water to cross. On a map with heights"><Percent value={f.terrain} def={d.terrain} onCommit={(n) => set({ terrain: n })} testId="change-terrain" /></Row>}
    </>;
  }
  if (f.style === 'fade') return <p className="muted small-text" data-testid="change-none">A fade has no front: the colour changes everywhere at once. Another movement has one.</p>;
  if (part === 'front') {
    const front = f.front, to = (p: Partial<typeof front>) => set({ front: p });
    return <>
      <Check label="A line there" words="Shown" on={front.show} onChange={(on) => to({ show: on })} testId="change-front-show" />
      {front.show && <>
        <Row label="Kind"><select value={front.dash ?? 'solid'} onChange={(e) => to({ dash: e.target.value as 'solid' })} data-testid="change-front-dash"><option value="solid">A whole line</option><option value="dashed">Dashes</option><option value="dotted">Dots</option></select></Row>
        <Colour label="Colour" value={front.color === 'auto' ? undefined : front.color} follows="The new owner's, lighter" first={d.front.color === 'auto' ? '#ffe9a6' : d.front.color} onChange={(c) => to({ color: c ?? 'auto' })} testId="change-front-colour" />
        <Row label="Width"><Num value={front.width} min={0.5} max={40} top={12} step={0.1} def={d.front.width} onCommit={(n) => to({ width: n })} testId="change-front-width" /></Row>
        <Row label="Glow"><Num value={front.glow} min={0} max={80} top={60} step={1} def={d.front.glow} onCommit={(n) => to({ glow: n })} testId="change-front-glow" /></Row>
        {front.glow > 0 && <Colour label="Glow's colour" value={front.glowColor} follows="As the line" first="#ff7a45" onChange={(c) => to({ glowColor: c })} testId="change-glow-colour" />}
      </>}
    </>;
  }
  if (part === 'edge') return <>
    {f.style !== 'dissolve' && <Row label="Ragged" title="From a clean front to long fingers and bays"><Percent value={f.roughness} def={d.roughness} onCommit={(n) => set({ roughness: n })} testId="change-roughness" /></Row>}
    <Row label="Soft" title="The new colour running softly ahead of the front"><Percent value={f.soft} def={d.soft} onCommit={(n) => set({ soft: n })} testId="change-soft" /></Row>
  </>;
  return <>
    <Row label="Glow" title="The land just taken glows, fading behind the front"><Percent value={f.wake} def={d.wake} onCommit={(n) => set({ wake: n })} testId="change-wake" /></Row>
    {f.wake > 0 && <>
      <Row label="How long it glows" title="In hundredths of its usual time"><Percent value={f.wakeLong ?? 1} min={0.2} max={3} def={1} step={10} onCommit={(n) => set({ wakeLong: n })} testId="change-wake-long" /></Row>
      <Colour label="Colour" value={f.wakeColor} follows="As the front line" first="#ff7a45" onChange={(c) => set({ wakeColor: c })} testId="change-wake-colour" />
    </>}
  </>;
}

/** One part of the look of border changes: an event's, or (null) every change's without its own. */
export function ChangePart({ event, part }: { event: string | null; part: string }) {
  const s = useStore(), { look, own } = lookNow(s.world!, event), f = fullLook(look), from = TRANSITION_LOOKS.find((l) => l.id === (look?.look ?? 'clean'))!, d = fullLook({ look: from.id, set: {} });
  const changed = !!look && Object.keys(look.set).some((k) => k !== 'seconds'), mine = !event || own;
  return (
    <div className="lk-fields">
      {s.mode === 'present' && s.looksScope === 'shot' && <p className="muted small-text">Same in all shots; for one shot, use its Transitions.</p>}
      <Cards event={event} on={changed ? null : from.id} />
      {/* (Off the Looks page there is no stage: a small one here.) */}
      {!changeSubject(s) && <TransitionPreview tr={{ ...DEFAULT_TRANSITIONS, ...f }} />}
      <Settings event={event} part={part} f={f} d={d} />
      {changed && mine && <div className="lk-foot"><span className="muted">{from.name}, changed.</span><button className="small link lk-end" onClick={() => setLook(event, { look: from.id, set: !event && look.set.seconds ? { seconds: look.set.seconds } : {} })} data-testid="change-back">Back to {from.name}</button></div>}
    </div>
  );
}
