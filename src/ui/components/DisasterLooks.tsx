// The editing place of a disaster's look (D13001): press a strike on the map, pick a ready-made picture, see it at
// once. One row of small pictures of the very thing (Symbol, Realistic, Rings; pointing at one tries it on the map,
// pressing it keeps it, one undo takes it back), what a change goes to (this one, every strike on the map, the ones
// chosen with Ctrl+click), the look's few settings, and what can be shown with any look: all off unless chosen. Every
// other kind of disaster has the same row and settings (D13004, D13007): its parts and colours come from its kind. One
// kept from before draws as before until its one button here is pressed.
import { Fragment, useEffect, useRef, useState } from 'react';
import { useStore } from '../store.ts';
import { Icon } from './Icon.tsx';
import * as cmd from '../../domain/commands.ts';
import { compare } from '../../core-time/index.ts';
import { strikesOn, strikeCount, type DisasterThing } from '../../domain/disaster-things.ts';
import type { DisasterId, LookChange } from '../../domain/disasters.ts';
import { APPEARANCES, KIND_LOOKS, aboutLook, appearancesOf, colourOfKind, coloursOf, extrasOf, partsOf, signOfKind, signsOf, sizeAsYield, SIGN_SIZE, SIGN_SIZES, STAYS, SIGN_ARRIVES, ARRIVE_SECONDS, ARRIVE_SECONDS_RANGE, WAVES, WAVES_MOST, WAVE_REACH, WAVE_REACH_RANGE, GLOW_MOST, FAINT_LEAST, PLAY_SECONDS, PLAY_SECONDS_RANGE, PART_MOST, LARGER_MOST, RINGS, RING_WIDTH, RING_WIDTH_RANGE, RING_TINT_MOST, RING_SECONDS, RING_SECONDS_MOST, type Appearance, type ExtraId, type LookStyle, type StrikeSign } from '../../domain/disaster-looks.ts';
import { isSlow, LIFE_SECONDS } from '../../domain/disaster-real.ts';
import { Api } from '../api.ts';
import { assetUrl } from '../../render-engine/assets.ts';
import { drawLookPicture, drawSignPicture } from '../../render-engine/disaster-draw.ts';
import { OwnLooksRow } from './OwnLooksRow.tsx';
import { disasterWearer, giveOwnLook, lookKindOfDisaster, lookToSave, usualNameFor, wornBy } from '../../domain/own-looks.ts';
import { looksUi, setLookScope, clearChosen, chosenStrikes, strikesInScope, playStrikes, tryLook, setPlaceLook, setPlaceOther } from '../disaster-looks-ui.ts';

/** A small picture of a look, drawn by the look's own drawing. */
export function LookPicture({ look, kt, style, kind = 'nuclear', width = 62, height = 54 }: { look: Appearance | 'before'; kt: number; style?: LookStyle; kind?: DisasterId; width?: number; height?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const key = `${look}|${kind}|${kt}|${JSON.stringify(style ?? {})}|${width}x${height}`;
  useEffect(() => {
    const c = ref.current, ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const k = Math.min(2, window.devicePixelRatio || 1) * 2;
    c.width = Math.round(width * k); c.height = Math.round(height * k);
    drawLookPicture(ctx, c.width, c.height, look, { kt, style, kind });
  }, [key]);
  return <canvas ref={ref} className="dlook-picture" style={{ width, height }} aria-hidden="true" />;
}

function SignPicture({ sign, colour, disc = true }: { sign: StrikeSign; colour: string; disc?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current, ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    c.width = c.height = 52;
    drawSignPicture(ctx, 52, sign, colour, disc);
  }, [sign, colour, disc]);
  return <canvas ref={ref} style={{ width: 22, height: 22 }} aria-hidden="true" />;
}


/** The look of the strike chosen: its row of pictures, what a change goes to, its settings. */
export function DisasterLooks({ th }: { th: DisasterThing }) {
  const s = useStore();
  const w = s.world!;
  // (D13004) Every kind of disaster has the row; "strike" below is the kind's own word.
  const kind = th.kind, K = KIND_LOOKS[kind], strike = kind === 'nuclear', one = K.one, eq = sizeAsYield(kind, th.size);
  const count = (n: number, what = one) => `${n.toLocaleString('en')} ${n === 1 ? what : what === one ? K.many : `${what}s`}`;
  const all = strikesOn(w, th.spaceId, kind), chosen = chosenStrikes(kind);
  // (Another strike pressed that is not one of the chosen: changes go to it alone again.)
  useEffect(() => { if (looksUi.chosen.size ? !looksUi.chosen.has(th.id) : looksUi.scope !== 'one') clearChosen(); }, [th.id]);
  useEffect(() => () => tryLook(null), []);
  const scope = looksUi.scope === 'chosen' && !chosen.length ? 'one' : looksUi.scope;
  const targets = strikesInScope(th.id), ids = targets.map((x) => x.id);
  const named = targets.filter((x) => x.look?.appearance), kept = all.filter((x) => !x.look?.appearance);
  const look = th.look?.appearance ?? null, style = th.look?.style ?? {}, extras = th.look?.extras ?? {};
  // (D13007: a flood, a fire or a drought follows the days; every other kind plays in seconds.)
  const slow = isSlow(kind);
  const struck = (x: DisasterThing) => !!x.t && compare(x.t, s.time) <= 0;
  /** A change kept: one step, one undo. The Realistic look given plays at once. */
  const apply = (change: LookChange, to = ids) => {
    tryLook(null);
    if (!to.length) return;
    const done = s.execute((wd) => cmd.setDisasterLooks(wd, to, change));
    if (done && (change.appearance === 'realistic' || change.appearance === 'symbol')) playStrikes(to);
  };
  /** Its settings and what is shown with it go to the strikes that have a look named (one kept from before is given a look by its picture). */
  const tune = (change: LookChange) => apply(change, named.map((x) => x.id));
  const tryOn = (change: LookChange | null) => tryLook(change ? named.map((x) => x.id) : null, change ?? undefined);
  // (D13002) Many strikes brushed at once are one thing here: "this attack"; the numbers count strikes, not things.
  const set = th.set, total = strikeCount(all);
  const ownKind = lookKindOfDisaster(kind);
  // (The three fit side by side: "All 1,000", without the kind's word, where there is no room for it.)
  const oneWords = set ? (strike ? 'This attack' : 'This stroke') : 'This one', chosenWords = `Chosen${chosen.length ? ` ${chosen.length}` : ''}`;
  const allWords = oneWords.length + chosenWords.length + count(total).length <= 25 ? count(total) : total.toLocaleString('en');
  const what = scope === 'one' ? (set ? `all ${count(set.count)} of this ${strike ? 'attack' : 'brush stroke'}` : `this ${one}`) : scope === 'all' ? `all ${count(total)} on this map` : `the ${count(strikeCount(targets))} chosen`;
  return (
    <div className="disaster-looks" data-testid="disaster-looks">
      <div className="dlook-line">
        <span className="dlook-label">Change</span>
        <span className="seg" role="group" aria-label="What a change goes to">
          <button className={`small ${scope === 'one' ? 'on' : ''}`} onClick={() => setLookScope('one')} title={set ? `Changes go to the ${count(set.count)} of this ${strike ? 'attack' : 'brush stroke'}` : `Changes go to this ${one} alone`} data-testid="disaster-scope-one">{oneWords}</button>
          <button className={`small ${scope === 'all' ? 'on' : ''}`} disabled={all.length < 2} onClick={() => setLookScope('all')} title={`Changes go to every ${strike ? 'nuclear strike' : one} on this map`} data-testid="disaster-scope-all">All {allWords}</button>
          <button className={`small ${scope === 'chosen' ? 'on' : ''}`} disabled={chosen.length < 1} onClick={() => setLookScope('chosen')} title={`Changes go to the ${K.many} chosen together: Ctrl+click ${K.many} on the map to add them or take them out`} data-testid="disaster-scope-chosen">{chosenWords}</button>
        </span>
      </div>
      <div className="dlook-line">
        <span className="dlook-label">Look</span>
        <div className="dlook-row" onMouseLeave={() => tryOn(null)}>
          {appearancesOf(kind).map((a) => (
            <button key={a.id} className={`dlook-tile ${look === a.id ? 'on' : ''}`} onMouseEnter={() => tryOn({ appearance: a.id })} onMouseLeave={() => tryOn(null)}
              onClick={() => apply({ appearance: a.id })} title={`${aboutLook(kind, a.id)}${!strike && a.id === 'symbol' && K.area ? ', with a quiet outline of the land it covers' : ''}. Press to give it to ${what}; one undo takes it back.`} aria-pressed={look === a.id} data-testid={`disaster-look-${a.id}`}>
              <LookPicture look={a.id} kt={eq} style={style} kind={kind} width={look || !strike ? 56 : 42} />
              <span>{a.name}</span>
            </button>
          ))}
          {!look && strike && (
            <button className="dlook-tile on" title="The look from before the ready-made ones: its conditions as colours. It stays until a picture here is pressed." aria-pressed="true" data-testid="disaster-look-before">
              <LookPicture look="before" kt={th.size} width={42} />
              <span>As before</span>
            </button>
          )}
          {!strike && (
            // (D13004) Another kind can go back to its conditions as colours (the look before the ready-made ones).
            <button className={`dlook-tile ${look ? '' : 'on'}`} onClick={() => { if (look) apply({ appearance: null }); }} title={`Its conditions as colours, spreading over the days: the look before the ready-made ones.${look ? ` Press to give it to ${what}; one undo takes it back.` : ''}`} aria-pressed={!look} data-testid="disaster-look-before">
              <LookPicture look="before" kt={eq} kind={kind} width={56} />
              <span>Conditions</span>
            </button>
          )}
        </div>
      </div>
      {/* (D13009) Looks of one's own of this kind: saved from here, given again by a press. */}
      {ownKind && <OwnLooksRow kind={ownKind} value={lookToSave(th)} wearer={disasterWearer(kind, th.id)} worn={wornBy(w, th)} usualName={usualNameFor(kind, look ?? 'symbol')} what={what}
        onGive={(l) => { tryLook(null); if (s.did((wd) => giveOwnLook(wd, l.id, ids.map((x) => disasterWearer(kind, x)))) && (l.value.appearance === 'realistic' || l.value.appearance === 'symbol')) playStrikes(ids); }}
        picture={(l) => <LookPicture look={l.value.appearance} kt={eq} style={l.value.style} kind={kind} width={56} />} />}
      {kept.length > 0 && (
        <div className="dlook-kept">
          <span className="muted">{kept.length === all.length ? (total === 1 ? `This ${one} has the earlier look.` : `This map's ${count(total)} have the earlier look.`) : `${count(strikeCount(kept))} on this map ${strikeCount(kept) === 1 ? 'has' : 'have'} the earlier look.`}</span>
          <button className="small" onClick={() => apply(strike ? {} : { appearance: 'symbol' }, kept.map((x) => x.id))} title={strike ? 'Gives every strike on this map that still has the earlier look a ready-made one: a Symbol, or Rings where it was drawn as map rings. Their smoke and fallout are switched off. One undo takes it back.' : `Gives every ${one} on this map that still has the earlier look its sign${K.area ? ' and outline' : ''}. One undo takes it back.`} data-testid="disaster-look-new">Give {strikeCount(kept) === 1 ? 'it' : 'them'} the new look</button>
        </div>
      )}
      {look && <>
        <div className="dlook-line">
          <span className="dlook-label" />
          <button className="small" disabled={!targets.some(struck)} onClick={() => playStrikes(targets.filter(struck).map((x) => x.id))} title={targets.some(struck) ? (look !== 'realistic' ? 'Shows it arriving again' : strike ? 'Plays its seconds again on the map: flash, fireball, shock wave, cloud' : slow ? 'Shows its days in some seconds, from its first to its full extent, then the date viewed again' : 'Plays its seconds again on the map') : `The date viewed is before it ${slow ? 'begins' : 'strikes'}`} data-testid="disaster-look-play"><Icon name="play" size={12} /> Play</button>
          <span className="muted dlook-note">{look !== 'realistic' ? '' : strike ? 'Seconds on the screen; the burnt ground stays.' : slow ? 'Its days in some seconds; then the date viewed.' : 'Seconds on the screen; what it leaves stays.'}</span>
        </div>
        {look === 'symbol' && <>
          <div className="dlook-line">
            <span className="dlook-label">Sign</span>
            <span className="dlook-signs" onMouseLeave={() => tryOn(null)}>
              {signsOf(kind).map((g) => <button key={g.id} className={`dlook-sign ${signOfKind(kind, style) === g.id ? 'on' : ''}`} onMouseEnter={() => tryOn({ style: { sign: g.id } })} onClick={() => tune({ style: { sign: g.id } })} title={g.name} aria-label={g.name} aria-pressed={signOfKind(kind, style) === g.id} data-testid={`disaster-sign-${g.id}`}><SignPicture sign={g.id} colour={colourOfKind(kind, style)} disc={style.disc !== false} /></button>)}
            </span>
          </div>
          <Tried label="Size" title={`The sign's width on the screen${strike ? ' for a megaton' : ''}; it stays that size however far the map is zoomed`} value={style.size ?? SIGN_SIZE} onTry={(v) => tryOn({ style: { size: v } })} onKeep={(v) => tune({ style: { size: v } })}>
            {(v, on) => <><input type="range" min={SIGN_SIZES[0]} max={SIGN_SIZES[1]} step={1} value={v} {...on} data-testid="disaster-sign-size" /><span className="dlook-value">{v} px</span></>}
          </Tried>
          <label className="check dlook-check" title={strike ? "A larger bomb's sign is larger, a smaller one's smaller" : `A larger ${one}'s sign is larger, a smaller one's smaller`}>
            <input type="checkbox" checked={style.byYield !== false} onChange={(e) => tune({ style: { byYield: e.target.checked ? undefined : false } })} data-testid="disaster-sign-by-yield" /> {strike ? 'Larger for a larger yield' : 'Larger for a larger one'}
          </label>
          {K.area && (
            <label className="check dlook-check" title="A thin line round the land it covers, with a faint tint; it follows the coast and the days">
              <input type="checkbox" checked={style.area !== false} onChange={(e) => tune({ style: { area: e.target.checked ? undefined : false } })} data-testid="disaster-sign-area" /> Its area outlined
            </label>
          )}
          <Tried label="Colour" title={`The sign's colour, on its dark disc${K.area ? "; its outline's too" : ''}`} value={colourOfKind(kind, style)} onTry={(v) => tryOn({ style: { colour: v } })} onKeep={(v) => tune({ style: { colour: v } })}>
            {(v, on) => <><input type="color" value={v} {...on} data-testid="disaster-sign-colour" /><span className="muted dlook-note">on a dark disc</span></>}
          </Tried>
        </>}
        <div className="dlook-line">
          <span className="dlook-label">Stays</span>
          <select value={String(style.stays ?? '')} onChange={(e) => tune({ style: { stays: e.target.value ? Number(e.target.value) : undefined } })} title="For how long the look stays on the map after it strikes" data-testid="disaster-look-stays">
            {STAYS.map(([days, name]) => <option key={name} value={days ?? ''}>{name}</option>)}
            {style.stays && !STAYS.some(([d]) => d === style.stays) && <option value={style.stays}>{Math.round(style.stays)} days</option>}
          </select>
        </div>
        {look !== 'symbol' && (
          <label className="check dlook-check" title="Far out it is drawn larger than it is (a point of light, a dark dot, a small mark), so that it is never unseen. Off: always its true size.">
            <input type="checkbox" checked={!style.trueSize} onChange={(e) => tune({ style: { trueSize: e.target.checked ? undefined : true } })} data-testid="disaster-look-far" /> Seen from far out
          </label>
        )}
        {look === 'rings' && (
          <label className="check dlook-check" title="Each ring's name and distance written on it, where there is room">
            <input type="checkbox" checked={style.ringNames !== false} onChange={(e) => tune({ style: { ringNames: e.target.checked ? undefined : false } })} data-testid="disaster-look-ring-names" /> The rings' names
          </label>
        )}
        <div className="dlook-also">Also shown, with any look</div>
        <div className="dlook-extras">
          {extrasOf(kind, look).filter((x) => !(set && x.id === 'name')).map((x) => <Extra key={x.id} id={x.id} name={x.name} about={x.about} on={!!extras[x.id]} set={(on) => tune({ extras: { [x.id]: on } })} />)}
          {look === 'symbol' && (
            <label className="check" title={`Its ${strike ? 'yield' : 'size'} in words under its sign, where there is room`}>
              <input type="checkbox" checked={style.yieldText !== false} onChange={(e) => tune({ style: { yieldText: e.target.checked ? undefined : false } })} data-testid="disaster-look-yield" /> Its {strike ? 'yield' : 'size'} under it
            </label>
          )}
          {!set && (strike || kind === 'accident') && <label className="check" title="Radiation drifting with the winds for days, thinning out.">
            <input type="checkbox" checked={!!th.look?.air} onChange={(e) => { const on = e.target.checked; s.execute((wd) => cmd.updateDisaster(wd, th.id, { air: on })); }} data-testid="disaster-look-air" /> Radiation in the air
          </label>}
        </div>
        <div className="dlook-line">
          <button className="small dlook-more" onClick={() => { looksUi.more = !looksUi.more; s.notify(); }} aria-expanded={looksUi.more} title={`How the ${APPEARANCES.find((a) => a.id === look)!.name} look plays, part by part`} data-testid="disaster-look-more"><Icon name={looksUi.more ? 'down' : 'right'} size={12} /> More</button>
          {looksUi.more && PLAY_KEYS[look].some((k) => style[k] !== undefined) && <button className="small" onClick={() => tune({ style: Object.fromEntries(PLAY_KEYS[look].map((k) => [k, undefined])) })} title="Every setting below back to its usual value; one undo takes it back" data-testid="disaster-look-usual">Back to the usual</button>}
        </div>
        {looksUi.more && <MoreLook kind={kind} look={look} style={style} tune={tune} tryOn={tryOn} colour={colourOfKind(kind, style)} />}
      </>}
    </div>
  );
}

/** (D13003) The settings of how each look plays: the ones "Back to the usual" puts back. */
const PLAY_KEYS: Record<Appearance, Array<keyof LookStyle>> = {
  symbol: ['arrive', 'arriveSeconds', 'shake', 'waves', 'waveReach', 'waveColour', 'flash', 'glow', 'disc', 'faint', 'image'],
  realistic: ['playSeconds', 'parts', 'fireColour', 'cloudColour', 'groundColour', 'larger'],
  rings: ['ringsShown', 'ringColours', 'ringWidth', 'ringTint', 'ringSeconds'],
};

/**
 * (D13003) How a look plays, behind "More" so that the main settings stay few: the sign's coming, the parts of the play
 * from above, the rings one by one. Each is tried on the map while it is dragged and kept as one step when let go.
 */
function MoreLook({ kind, look, style, tune, tryOn, colour: signColour }: { kind: DisasterId; look: Appearance; style: LookStyle; tune: (c: LookChange) => void; tryOn: (c: LookChange | null) => void; colour: string }) {
  const s = useStore();
  const slider = (label: string, title: string, key: 'arriveSeconds' | 'shake' | 'waveReach' | 'flash' | 'glow' | 'faint' | 'playSeconds' | 'larger' | 'ringWidth' | 'ringTint' | 'ringSeconds', usual: number, min: number, max: number, step: number, words: (v: number) => string) => (
    <Tried label={label} title={title} value={style[key] ?? usual} onTry={(v) => tryOn({ style: { [key]: v } })} onKeep={(v) => tune({ style: { [key]: v } })}>
      {(v, on) => <><input type="range" min={min} max={max} step={step} value={v} {...on} data-testid={`disaster-more-${key}`} /><span className="dlook-value">{words(v)}</span></>}
    </Tried>
  );
  const pct = (v: number) => `${Math.round(v * 100)} %`, secs = (v: number) => `${+v.toFixed(v < 10 ? 1 : 0)} s`;
  const colour = (label: string, title: string, value: string, set: (v: string | undefined) => LookChange, usual: boolean, note: string) => (
    <Tried label={label} title={title} value={value} onTry={(v) => tryOn(set(v))} onKeep={(v) => tune(set(v))}>
      {(v, on) => <><input type="color" value={v} {...on} data-testid={`disaster-more-${label.toLowerCase().replace(/\W+/g, '-')}`} />{usual ? <span className="muted dlook-note">{note}</span> : <button className="small" onClick={(e) => { e.preventDefault(); tune(set(undefined)); }} title="Back to its usual colour">Usual</button>}</>}
    </Tried>
  );
  if (look === 'symbol') {
    const pick = async (files: FileList | null) => {
      const file = files?.[0];
      if (!file || !s.projectId) return;
      if (!file.type.startsWith('image/')) { s.toast(`${file.name} is not a picture.`, 'error'); return; }
      try { const up = await Api.uploadAsset(s.projectId, file); tune({ style: { image: up.file } }); } catch (e) { s.toast((e as Error).message, 'error'); }
    };
    return (
      <div className="dlook-more-body" data-testid="disaster-more-symbol">
        <div className="dlook-line" title="How the sign comes when it strikes">
          <span className="dlook-label">Comes</span>
          <select value={style.arrive ?? 'grow'} onChange={(e) => tune({ style: { arrive: e.target.value === 'grow' ? undefined : e.target.value as LookStyle['arrive'] } })} data-testid="disaster-more-arrive">
            {SIGN_ARRIVES.map((a) => <option key={a.id} value={a.id} title={a.about}>{a.name}</option>)}
          </select>
        </div>
        {(style.arrive ?? 'grow') !== 'once' && slider('in', 'In how many seconds it comes', 'arriveSeconds', ARRIVE_SECONDS, ARRIVE_SECONDS_RANGE[0], ARRIVE_SECONDS_RANGE[1], 0.05, secs)}
        {slider('Shake', 'How hard it trembles as it comes', 'shake', 0, 0, 1, 0.05, pct)}
        <div className="dlook-line" title="Rings running out from it as it comes, one after another">
          <span className="dlook-label">Waves</span>
          <span className="seg" role="group" aria-label="How many waves run out">
            {Array.from({ length: WAVES_MOST + 1 }, (_, n) => <button key={n} className={`small ${(style.waves ?? WAVES) === n ? 'on' : ''}`} onClick={() => tune({ style: { waves: n } })} data-testid={`disaster-more-waves-${n}`}>{n === 0 ? 'None' : n}</button>)}
          </span>
        </div>
        {(style.waves ?? WAVES) > 0 && <>
          {slider('reach', 'How far the waves run out, in widths of the sign', 'waveReach', WAVE_REACH, WAVE_REACH_RANGE[0], WAVE_REACH_RANGE[1], 0.1, (v) => `${+v.toFixed(1)} ×`)}
          {colour('colour', "The waves' colour", style.waveColour ?? signColour, (v) => ({ style: { waveColour: v } }), !style.waveColour, "the sign's")}
        </>}
        {slider('Flash', 'A white flash first, as it comes', 'flash', 0, 0, 1, 0.05, pct)}
        {slider('Glow', "Its glow's strength", 'glow', 1, 0, GLOW_MOST, 0.05, pct)}
        {slider('Fainter', 'How much of it is left once it has come', 'faint', 1, FAINT_LEAST, 1, 0.05, pct)}
        <label className="check dlook-check" title="Its dark disc with a thin edge of its colour. Off: the mark alone.">
          <input type="checkbox" checked={style.disc !== false} onChange={(e) => tune({ style: { disc: e.target.checked ? undefined : false } })} data-testid="disaster-more-disc" /> Its dark disc
        </label>
        <div className="dlook-line" title="A picture of your own as the sign, in place of the mark">
          <span className="dlook-label">Picture</span>
          {style.image && <img className="dlook-own" src={assetUrl(style.image)} alt="" />}
          <label className="file-button small">{style.image ? 'Another…' : 'Your own…'}<input type="file" accept="image/*" onChange={(e) => { void pick(e.target.files); e.target.value = ''; }} data-testid="disaster-more-image" /></label>
          {style.image && <button className="small" onClick={() => tune({ style: { image: undefined } })} title="The mark again" data-testid="disaster-more-image-off">Remove</button>}
        </div>
      </div>
    );
  }
  if (look === 'realistic') {
    return (
      <div className="dlook-more-body" data-testid="disaster-more-realistic">
        {isSlow(kind)
          // (D13007: a slow one's days, shown in half that many seconds.)
          ? slider('Plays', 'In how many seconds its days are shown when it is placed or played', 'playSeconds', PLAY_SECONDS, PLAY_SECONDS_RANGE[0], PLAY_SECONDS_RANGE[1], 1, (v) => secs((v * LIFE_SECONDS) / PLAY_SECONDS))
          : slider('Plays', kind === 'nuclear' ? 'How long the whole play lasts on the screen: flash, fireball, shock wave and cloud' : 'How long the whole play lasts on the screen', 'playSeconds', PLAY_SECONDS, PLAY_SECONDS_RANGE[0], PLAY_SECONDS_RANGE[1], 0.5, secs)}
        {partsOf(kind).map((p) => {
          const v = style.parts?.[p.id] ?? 1;
          return (
            <Tried key={p.id} label="" title={`${p.name}: on or off, and how strong`} value={v} onTry={(x) => tryOn({ style: { parts: { [p.id]: x } } })} onKeep={(x) => tune({ style: { parts: { [p.id]: x } } })}>
              {(x, on) => <>
                <span className="check dlook-part"><input type="checkbox" checked={x > 0} onChange={(e) => tune({ style: { parts: { [p.id]: e.target.checked ? undefined : 0 } } })} data-testid={`disaster-more-part-${p.id}`} /> {p.name}</span>
                <input type="range" min={0} max={PART_MOST} step={0.05} value={x} {...on} data-testid={`disaster-more-strength-${p.id}`} /><span className="dlook-value">{pct(x)}</span>
              </>}
            </Tried>
          );
        })}
        {coloursOf(kind).map((c) => <Fragment key={c.key}>{colour(c.name, kind === 'nuclear' && c.key === 'fireColour' ? "The fireball's colour (white at its heart)" : `Colour: ${c.name.toLowerCase()}`, style[c.key] ?? c.usual, (v) => ({ style: { [c.key]: v } }), !style[c.key], 'usual')}</Fragment>)}
        {!isSlow(kind) && slider('Larger', 'So many times larger than life, so that it is seen from farther out', 'larger', 1, 1, LARGER_MOST, 0.5, (v) => `${+v.toFixed(1)} ×`)}
      </div>
    );
  }
  return (
    <div className="dlook-more-body" data-testid="disaster-more-rings">
      {RINGS.map((r) => {
        const on = style.ringsShown?.[r.id] !== false, c = style.ringColours?.[r.id] ?? r.colour;
        return (
          <Tried key={r.id} label="" title={`${r.name}: shown or not, and its colour`} value={c} onTry={(v) => tryOn({ style: { ringColours: { [r.id]: v } } })} onKeep={(v) => tune({ style: { ringColours: { [r.id]: v } } })}>
            {(v, h) => <>
              <span className="check dlook-part wide"><input type="checkbox" checked={on} onChange={(e) => tune({ style: { ringsShown: { [r.id]: e.target.checked ? undefined : false } } })} data-testid={`disaster-more-ring-${r.id}`} /> {r.name}</span>
              <input type="color" value={v} {...h} data-testid={`disaster-more-ring-colour-${r.id}`} />
              {style.ringColours?.[r.id] && <button className="small" onClick={(e) => { e.preventDefault(); tune({ style: { ringColours: { [r.id]: undefined } } }); }} title="Back to its usual colour">Usual</button>}
            </>}
          </Tried>
        );
      })}
      {slider('Line', "The rings' line width", 'ringWidth', RING_WIDTH, RING_WIDTH_RANGE[0], RING_WIDTH_RANGE[1], 0.1, (v) => `${+v.toFixed(1)} px`)}
      {slider('Tint', "How strongly each ring's reach is tinted on the land", 'ringTint', 1, 0, RING_TINT_MOST, 0.05, pct)}
      {slider('Run out', 'In how many seconds the rings run out from the middle when it strikes', 'ringSeconds', RING_SECONDS, 0, RING_SECONDS_MOST, 0.1, secs)}
    </div>
  );
}

function Extra({ id, name, about, on, set }: { id: ExtraId; name: string; about: string; on: boolean; set: (on: boolean) => void }) {
  return <label className="check" title={about}><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} data-testid={`disaster-extra-${id}`} /> {name}</label>;
}

/**
 * A setting changed by dragging (a slider, a colour): tried on the map while it moves, kept as one step when let go.
 */
function Tried<T extends string | number>({ label, title, value, onTry, onKeep, children }: { label: string; title: string; value: T; onTry: (v: T) => void; onKeep: (v: T) => void; children: (v: T, on: { onChange: (e: React.ChangeEvent<HTMLInputElement>) => void; onPointerUp: () => void; onKeyUp: () => void; onBlur: () => void }) => React.ReactNode }) {
  const [draft, setDraft] = useState<T | null>(null);
  const now = useRef<T | null>(null), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const keep = () => { clearTimeout(timer.current); const v = now.current; now.current = null; setDraft(null); if (v !== null && v !== value) onKeep(v); };
  const on = {
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = (typeof value === 'number' ? Number(e.target.value) : e.target.value) as T;
      now.current = v; setDraft(v); onTry(v);
      // (A colour has no letting go: kept once it has rested for a moment.)
      if (typeof value !== 'number') { clearTimeout(timer.current); timer.current = setTimeout(keep, 450); }
    },
    onPointerUp: () => { if (typeof value === 'number') keep(); }, onKeyUp: () => { if (typeof value === 'number') keep(); }, onBlur: keep,
  };
  return <label className="dlook-line" title={title}><span className="dlook-label">{label}</span>{children(draft ?? value, on)}</label>;
}

/** The Disasters tool's row: the look a new strike is placed with. */
export function PlaceLooks({ kind = 'nuclear' }: { kind?: DisasterId }) {
  const s = useStore();
  void s;
  const p = looksUi.place;
  // (D13004) Another kind: its sign (the usual), as seen from above (D13007), or its conditions as colours.
  if (kind !== 'nuclear') return (
    <span className="place-looks" data-testid="disaster-place-looks">Look
      <span className="seg" role="group" aria-label={`The look a new ${KIND_LOOKS[kind].one} gets`}>
        <button className={`small ${looksUi.placeOther === 'symbol' ? 'on' : ''}`} onClick={() => setPlaceOther('symbol')} title={`A plain sign${KIND_LOOKS[kind].area ? ' and a quiet outline of the land it covers' : ''}`} aria-pressed={looksUi.placeOther === 'symbol'} data-testid="disaster-place-look-symbol">Symbol</button>
        {appearancesOf(kind).some((a) => a.id === 'realistic') && <button className={`small ${looksUi.placeOther === 'realistic' ? 'on' : ''}`} onClick={() => setPlaceOther('realistic')} title={aboutLook(kind, 'realistic')} aria-pressed={looksUi.placeOther === 'realistic'} data-testid="disaster-place-look-realistic">Realistic</button>}
        <button className={`small ${looksUi.placeOther === 'conditions' ? 'on' : ''}`} onClick={() => setPlaceOther('conditions')} title="Its conditions as colours, spreading over the days" aria-pressed={looksUi.placeOther === 'conditions'} data-testid="disaster-place-look-conditions">Conditions</button>
      </span>
    </span>
  );
  return (
    <span className="place-looks" data-testid="disaster-place-looks">Look
      <span className="seg" role="group" aria-label="The look a new strike gets">
        {APPEARANCES.map((a) => <button key={a.id} className={`small ${p.appearance === a.id ? 'on' : ''}`} onClick={() => setPlaceLook({ appearance: a.id })} title={a.about} aria-pressed={p.appearance === a.id} data-testid={`disaster-place-look-${a.id}`}>{a.name}</button>)}
      </span>
    </span>
  );
}
