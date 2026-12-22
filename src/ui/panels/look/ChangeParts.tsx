// The parts of a border change's look (D7003): Movement, Front line, Edge, Land behind, for the whole project or for one
// event. On top of each the ten ready-made looks as pictures; under them only the settings of the part that is open, and
// only those that do something in the movement chosen. The stage shows every one as it is dragged.
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../store.ts';
import { TRANSITION_LOOKS, eventScreenSeconds, type ShotTransitions, type TransitionEasing } from '../../../presentation/sequence.ts';
import { fullLook, projectChangeLook, type ChangeLook, type FullLook } from '../../../presentation/change-look.ts';
import { CHANGE_LOOK, changeWearer } from '../../../domain/change-look-commands.ts';
import { looksOf, wearLook, wearersOf, type NamedLook } from '../../../domain/looks-store.ts';
import { changeLook, changeSeconds, changeSubject, changesAll, giveNamed, giveReady, lookMenu, eventsAlike, eventsChosen, lookShown, lookToThis, readEvents, lookedAt, newLook, type ChangeSubject } from '../../change-stage.ts';
import { editAll, setting } from '../../look-edit.ts';
import { AlikeFoot, ManyEvents } from '../../components/Many.tsx';
import { partTabs } from '../../looks-parts.ts';
import { startEffectDrag } from '../../effect-drag.ts';
import { changeItem, ownChangeItem } from '../../../render-engine/effects-catalogue.ts';
import { openMenu } from '../../components/ContextMenu.tsx';
import { NameHere } from './OwnLooks.tsx';
import { stageClock } from '../../stage-clock.ts';
import { Check, Line, Num, Percent, Row } from '../../components/LookFields.tsx';
import { ChangePicture } from '../../components/ChangePicture.tsx';
import { TransitionPreview } from '../../components/TransitionLook.tsx';
import { Icon } from '../../components/Icon.tsx';
import { DEFAULT_TRANSITIONS } from '../../../presentation/sequence.ts';

/** How many of one's own are beside the ready-made ones: two rows. */
const ROOM = 10;
/** The ready-made looks, and one's own under them: pointed at, shown on the stage; pressed, given; dragged onto an event, given to that. */
function Cards({ sub, on, worn }: { sub: ChangeSubject; on: string | null; worn: string | null }) {
  const s = useStore(), w = s.world!, mine = looksOf(w, CHANGE_LOOK), [pointed, setPointed] = useState<string | null>(null), [making, setMaking] = useState(false);
  const named = pointed ?? (worn ? mine.find((l) => l.id === worn)?.name : TRANSITION_LOOKS.find((l) => l.id === on)?.name);
  const look = (l: ChangeLook | null, name: string | null) => {
    setPointed(name);
    lookedAt.look = l; if (l && changeSubject(s) && stageClock.playing) stageClock.restart(); if (s.changeOnMap) s.notifyLive();
  };
  useEffect(() => () => { lookedAt.look = null; }, []);
  // (The last given first; in the order they had when the thing was chosen, so that none moves away under the pointer.)
  const key = sub.event ?? '', order = useRef<{ key: string; ids: string[] }>({ key: '-', ids: [] }), last = [...mine].sort((a, b) => b.used - a.used).map((l) => l.id);
  if (order.current.key !== key) order.current = { key, ids: last }; else { const had = order.current.ids.filter((id) => last.includes(id)), more = last.filter((id) => !had.includes(id)); if (more.length || had.length !== order.current.ids.length) order.current.ids = [...more, ...had]; }
  const at = worn ? order.current.ids.indexOf(worn) : -1;
  if (at >= ROOM) order.current.ids = [worn!, ...order.current.ids.filter((id) => id !== worn)];
  const yours = order.current.ids.slice(0, ROOM).map((id) => mine.find((l) => l.id === id)!);
  const done = (name: string | null): boolean => { if (!making) return true; if (name && !newLook(sub, name)) return false; setMaking(false); return true; };
  const card = (k: { id: string; name: string; title: string; look: ChangeLook; on: boolean; testId: string; give: () => void; own?: NamedLook<ChangeLook> }) => (
    <button key={k.id} type="button" className={`lk-card ${k.on ? 'on' : ''}`} aria-pressed={k.on} title={k.title} aria-label={k.name} onPointerEnter={() => look(k.look, k.name)} onPointerLeave={() => look(null, null)}
      onPointerDown={(e) => startEffectDrag(k.own ? ownChangeItem(k.own) : changeItem(k.id), e)} onContextMenu={k.own && ((e) => openMenu(e, lookMenu(k.id), k.name))} onClick={() => { setting.name = k.name; k.give(); }} data-testid={k.testId}>
      <span className="lk-pic" aria-hidden="true"><ChangePicture look={k.look} /></span><span className="lk-card-name"><span>{k.name}</span></span>
    </button>
  );
  return <>
    <div className="lk-ready five lk-changes" data-testid="change-looks">
      {TRANSITION_LOOKS.map((l) => card({ id: l.id, name: l.name, title: `${l.name}: ${l.note}`, look: { look: l.id, set: {} }, on: on === l.id, testId: `change-look-${l.id}`, give: () => giveReady(sub, l.id) }))}
    </div>
    {/* (D7004) One's own: a look's own page has none, being one. */}
    {!sub.look && <div className="lk-yours">
      <span className="lk-family">Yours</span>
      {making ? <NameHere value="" placeholder="Its name, then Enter" onDone={done} testId="change-new-name" /> : <>
        {mine.length > ROOM && <button className="small link" onClick={() => s.openPanel('library')} data-testid="change-looks-all">All {mine.length}</button>}
        <button className="small lk-end" onClick={() => setMaking(true)} title="What is set now, kept as a look of your own to give to any change" data-testid="change-new"><Icon name="plus" size={12} /> New look</button></>}
    </div>}
    {!sub.look && yours.length > 0 && <div className="lk-ready five lk-changes" data-testid="change-looks-yours">
      {yours.map((l) => card({ id: l.id, name: l.name, title: `${l.name}: worn by ${wearersOf(w, l.id).length}`, look: l.value, on: worn === l.id, testId: `change-look-${l.id}`, give: () => giveNamed(sub, l.id), own: l }))}
    </div>}
    {/* (A narrow panel has the pictures without their names: the one pointed at, or chosen, is named under them.) */}
    <p className="lk-changes-name" aria-hidden="true">{named ?? 'Changed by hand'}</p>
  </>;
}

/** A colour of its own, or the one it follows. */
function Colour({ set, label, value, follows, first, onChange, testId }: { set: string[]; label: string; value: string | undefined; follows: string; first: string; onChange: (c: string | undefined) => void; testId: string }) {
  return (
    <Line label={label} set={set}>
      <select value={value ? 'own' : ''} aria-label={label} onChange={(e) => onChange(e.target.value ? first : undefined)} data-testid={testId}><option value="">{follows}</option><option value="own">Its own</option></select>
      {value && <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={`${label}: its own`} data-testid={`${testId}-pick`} />}
    </Line>
  );
}

const MOVES: Array<[ShotTransitions['style'], string]> = [['border', 'Through the land, from the border'], ['advance', 'Outwards, from the middle'], ['dissolve', 'In patches'], ['fade', 'Fading in, all at once']];
const PACES: Array<[TransitionEasing, string]> = [['smooth', 'Slow at both ends'], ['linear', 'Even'], ['in', 'Slow at the start'], ['out', 'Slow at the end']];

function Settings({ sub, part, f, d }: { sub: ChangeSubject; part: string; f: FullLook; d: FullLook }) {
  const s = useStore(), { event } = sub, set = (p: Parameters<typeof changeLook>[1]) => changeLook(sub, p);
  if (part === 'move') {
    const shown = lookShown(s.world!, sub), own = sub.look ? shown.look?.set.seconds ?? null : event ? eventScreenSeconds(s.world!.get('event', event)?.presentation) : null, usual = fullLook(projectChangeLook(s.world!)).seconds, seconds = own ?? usual, one = !!event || !!sub.look;
    // (Of an event in a look that says how long: as long as the look says.)
    const says = event ? shown.worn?.value.set.seconds : undefined;
    return <>
      <Row label="How" set={['style', 'style']}><select value={f.style} onChange={(e) => set({ style: e.target.value as ShotTransitions['style'] })} data-testid="change-style">{MOVES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></Row>
      <Row label="Pace" set={['style', 'easing']}><select value={f.easing} onChange={(e) => set({ easing: e.target.value as TransitionEasing })} data-testid="change-easing">{PACES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></Row>
      <Row label="Seconds in a film" title="How long a change takes on screen, where it was recorded without a length of its own" set={['style', 'seconds']}><Num value={seconds} min={0.1} max={event ? 600 : 120} top={6} step={0.1} def={says ?? (one ? usual : DEFAULT_TRANSITIONS.seconds)} onCommit={(n) => changeSeconds(sub, n)} testId="change-seconds" /></Row>
      {one && own !== null && says === undefined && <div className="lk-foot"><button className="small link" onClick={() => changeSeconds(sub, null)} data-testid="change-seconds-clear">As long as the whole project's</button></div>}
      {f.style !== 'fade' && f.style !== 'dissolve' && <Row label="Slowed by mountains" title="And by water to cross. On a map with heights" set={['style', 'terrain']}><Percent value={f.terrain} def={d.terrain} onCommit={(n) => set({ terrain: n })} testId="change-terrain" /></Row>}
    </>;
  }
  if (f.style === 'fade') return <p className="muted small-text" data-testid="change-none">A fade has no front: the colour changes everywhere at once. Another movement has one.</p>;
  if (part === 'front') {
    const front = f.front, to = (p: Partial<typeof front>) => set({ front: p });
    return <>
      <Check set={['style', 'front', 'show']} label="A line there" words="Shown" on={front.show} onChange={(on) => to({ show: on })} testId="change-front-show" />
      {front.show && <>
        <Row label="Kind" set={['style', 'front', 'dash']}><select value={front.dash ?? 'solid'} onChange={(e) => to({ dash: e.target.value as 'solid' })} data-testid="change-front-dash"><option value="solid">A whole line</option><option value="dashed">Dashes</option><option value="dotted">Dots</option></select></Row>
        <Colour set={['style', 'front', 'color']} label="Colour" value={front.color === 'auto' ? undefined : front.color} follows="The new owner's, lighter" first={d.front.color === 'auto' ? '#ffe9a6' : d.front.color} onChange={(c) => to({ color: c ?? 'auto' })} testId="change-front-colour" />
        <Row label="Width" set={['style', 'front', 'width']}><Num value={front.width} min={0.5} max={40} top={12} step={0.1} def={d.front.width} onCommit={(n) => to({ width: n })} testId="change-front-width" /></Row>
        <Row label="Glow" set={['style', 'front', 'glow']}><Num value={front.glow} min={0} max={80} top={60} step={1} def={d.front.glow} onCommit={(n) => to({ glow: n })} testId="change-front-glow" /></Row>
        {(front.dash ?? 'solid') === 'solid' && f.style !== 'dissolve' && <Check set={['style', 'front', 'border']} label="Its border" words="The country's border along it" on={front.border !== false} onChange={(on) => to({ border: on })} testId="change-front-border" />}
        {front.glow > 0 && <Colour set={['style', 'front', 'glowColor']} label="Glow's colour" value={front.glowColor} follows="As the line" first="#ff7a45" onChange={(c) => to({ glowColor: c })} testId="change-glow-colour" />}
      </>}
    </>;
  }
  if (part === 'edge') return <>
    {f.style !== 'dissolve' && <Row label="Ragged" title="From a clean front to long fingers and bays" set={['style', 'roughness']}><Percent value={f.roughness} def={d.roughness} onCommit={(n) => set({ roughness: n })} testId="change-roughness" /></Row>}
    <Row label="Soft" title="The new colour running softly ahead of the front" set={['style', 'soft']}><Percent value={f.soft} def={d.soft} onCommit={(n) => set({ soft: n })} testId="change-soft" /></Row>
  </>;
  return <>
    <Row label="Glow" title="The land just taken glows, fading behind the front" set={['style', 'wake']}><Percent value={f.wake} def={d.wake} onCommit={(n) => set({ wake: n })} testId="change-wake" /></Row>
    {f.wake > 0 && <>
      <Row label="How long it glows" title="In hundredths of its usual time" set={['style', 'wakeLong']}><Percent value={f.wakeLong ?? 1} min={0.2} max={3} def={1} step={10} onCommit={(n) => set({ wakeLong: n })} testId="change-wake-long" /></Row>
      <Colour set={['style', 'wakeColor']} label="Colour" value={f.wakeColor} follows="As the front line" first="#ff7a45" onChange={(c) => set({ wakeColor: c })} testId="change-wake-colour" />
    </>}
  </>;
}

/** What each part holds, for making several events alike in it. */
const EVENT_PATHS: Record<string, string[][]> = {
  move: [['style', 'style'], ['style', 'easing'], ['style', 'seconds'], ['style', 'terrain']], front: ['show', 'dash', 'color', 'width', 'glow', 'border', 'glowColor'].map((k) => ['style', 'front', k]),
  edge: [['style', 'roughness'], ['style', 'soft']], behind: [['style', 'wake'], ['style', 'wakeLong'], ['style', 'wakeColor']],
};

/** One part of the look of border changes: an event's, every change's without its own, or a look's with a name. */
export function ChangePart({ sub, part }: { sub: ChangeSubject; part: string }) {
  const s = useStore(), w = s.world!, { look: has, own, worn, changed } = lookShown(w, sub), all = changesAll(w, sub);
  // (Where all that wear the look are changed, the look itself is shown: this one may have its own way in something.)
  const look = all && worn ? worn.value : has, f = fullLook(look), from = TRANSITION_LOOKS.find((l) => l.id === (look?.look ?? 'clean'))!;
  const ids = sub.event && s.selection?.kind === 'event' ? eventsChosen(s) : [], many = ids.length > 1 && ids[0] === sub.event;
  const alone = !!worn && !all, d = fullLook(alone ? worn!.value : { look: from.id, set: {} });
  const byHand = !!look && Object.keys(look.set).some((k) => k !== 'seconds'), mine = !sub.event || own, n = worn ? wearersOf(w, worn.id).length : 0;
  return (
    <div className="lk-fields">
      {s.mode === 'present' && s.looksScope === 'shot' && <p className="muted small-text">Same in all shots; for one shot, use its Transitions.</p>}
      <Cards sub={sub} on={byHand || alone ? null : from.id} worn={worn?.id ?? null} />
      {/* (Off the Looks page there is no stage: a small one here.) */}
      {!changeSubject(s) && <TransitionPreview tr={{ ...DEFAULT_TRANSITIONS, ...f }} />}
      <ManyEvents rows={many ? readEvents(w, ids) : []} name={sub.event ? w.get('event', sub.event)?.name ?? '' : ''} alike={(paths, name) => eventsAlike(sub.event!, paths, name)}>
        <Settings sub={sub} part={part} f={f} d={d} />
        <AlikeFoot paths={EVENT_PATHS[part] ?? []} name={partTabs('event').find((x) => x.id === part)?.name ?? 'Look'} />
      </ManyEvents>
      {alone ? changed && <div className="lk-foot" data-testid="look-changed"><span className="muted">{worn!.name}, changed.</span>
        <button className="small link lk-end" onClick={() => (many ? giveNamed(sub, worn!.id) : editAll((x) => wearLook(x, worn!.id, [changeWearer(sub.event)])))} data-testid="look-again">As the look again</button>
        {!many && <button className="small link" onClick={() => lookToThis(sub)} title={`"${worn!.name}" becomes what is set here${n > 1 ? `, on all ${n} that wear it` : ''}`} data-testid="look-to-this">Change the look to this</button>}</div>
        : byHand && mine && <div className="lk-foot"><span className="muted">{from.name}, changed.</span><button className="small link lk-end" onClick={() => giveReady(sub, from.id)} data-testid="change-back">Back to {from.name}</button></div>}
    </div>
  );
}
